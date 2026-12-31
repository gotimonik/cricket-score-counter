import AVFoundation
import CoreImage
import HaishinKit
import RTMPHaishinKit
import UIKit
import VideoToolbox
import WebKit

/// Go live from this phone: camera + score overlay → YouTube.
///
/// The overlay is our own /overlay page (score bar, FOUR / SIX / WICKET, the
/// scorer's cards) in a transparent web view. A picture of it is taken several
/// times a second and drawn into the video, so the phone sends one finished
/// picture, like OBS does on a computer. The preview shows exactly what
/// viewers get. The Android twin is LiveStreamActivity.java.
final class LiveStreamViewController: UIViewController {
    private enum Video {
        static let sideways = CGSize(width: 1280, height: 720)
        static let upright = CGSize(width: 720, height: 1280)
        static let fps: Float64 = 30
        static let bitrate = 3_500_000
        static let audioBitrate = 128_000
    }

    /// The overlay is redrawn about 15 times a second, less on slow phones.
    private static let overlayInterval: TimeInterval = 1.0 / 15
    /// YouTube accepts the connection first and drops a wrong key a moment later.
    private static let refusedWithin: TimeInterval = 15
    private static let retryAfter: UInt64 = 5_000_000_000

    private static let green = UIColor(red: 0x0F / 255, green: 0x2E / 255, blue: 0x25 / 255, alpha: 0.9)
    private static let red = UIColor(red: 0xD3 / 255, green: 0x2F / 255, blue: 0x2F / 255, alpha: 1)
    private static let orange = UIColor(red: 0xB4 / 255, green: 0x53 / 255, blue: 0x09 / 255, alpha: 0.95)
    private static let gold = UIColor(red: 0xD9 / 255, green: 0xB4 / 255, blue: 0x5A / 255, alpha: 0.55)

    private static let scoreNotice = "Score not loading. Check the internet. Trying again…"
    private static let hotNotice = "The phone is very hot. Move it to the shade."
    private static let pausedNotice = "The camera is paused by a call or another app."

    private enum State { case idle, connecting, live, reconnecting }

    /// The app is portrait-only on iPhone. While this is true AppDelegate also
    /// allows landscape; this screen then picks one (supportedInterfaceOrientations).
    private(set) static var isOpen = false

    private let overlayURL: URL
    /// An upright video (9:16) instead of a sideways one. Never changes while live.
    private var upright = false
    private var videoSize: CGSize { upright ? Video.upright : Video.sideways }

    private let mixer = MediaMixer()
    private var overlay: ImageScreenObject?
    private var camera: AVCaptureDevice?
    private var cameraStarting = false
    private var cameraReady = false
    private var switchingCamera = false
    private var muted = false
    private var zoomAtPinchStart: CGFloat = 1
    private var closed = false

    private var connection: RTMPConnection?
    private var stream: RTMPStream?
    private var statusWatcher: Task<Void, Never>?
    private var target: StreamTarget?
    private var state = State.idle
    /// Goes up with every connection, so news from an old one is ignored.
    private var attempt = 0
    private var liveSince: Date?
    private var kbps = 0
    /// Was live when the app went to the background: carries on when it's back.
    private var resumeLive = false

    private var overlayFailed = false
    private var adsBlocked = false
    /// The page is up and showing the score (not still loading).
    private var overlayReady = false
    private var snapshotStarted: Date?
    private var timers: [Timer] = []
    private var observers: [NSObjectProtocol] = []

    private let webBox = UIView(frame: CGRect(origin: .zero, size: Video.sideways))
    private let web: WKWebView
    private let preview = MTHKView(frame: .zero)
    private let status = PillLabel()
    private let scoreStatus = PillLabel()
    private let notice = PillLabel()
    private lazy var liveButton = makeButton("Go live", color: Self.red) { [weak self] in self?.liveTapped() }
    private lazy var muteButton = makeButton("Mute", color: Self.green) { [weak self] in self?.toggleMute() }
    private lazy var flipButton = makeButton("Flip", color: Self.green) { [weak self] in self?.flip() }
    private lazy var shareButton = makeButton("Share", color: Self.green) { [weak self] in self?.shareLink() }
    private lazy var shapeButton = makeButton("Upright", color: Self.green) { [weak self] in self?.changeShape() }
    private lazy var backButton = makeButton("‹ Back", color: Self.green) { [weak self] in self?.leaveTapped() }
    /// The status and the score: next to each other, or one above the other.
    private lazy var labels = UIStackView(arrangedSubviews: [status, scoreStatus])
    private lazy var top = UIStackView(arrangedSubviews: [backButton, labels])
    /// Everything but Go live: a column, or a row under it.
    private lazy var tools = UIStackView(arrangedSubviews: [muteButton, flipButton, shareButton, shapeButton])
    private lazy var side = UIStackView(arrangedSubviews: [liveButton, tools])
    private var sidewaysLayout: [NSLayoutConstraint] = []
    private var uprightLayout: [NSLayoutConstraint] = []
    private var panel: CameraPanel?

    // Going live with a YouTube account (YouTubeLive).
    /// Turned on by the website, once Google has approved the app for it.
    private var youtubeOffered = false
    /// "Team A vs Team B · Tournament", from the overlay page.
    private var matchTitle = ""
    /// What was filled in, kept while Google's page is open.
    private var form = YouTubeForm()
    /// Making the live stream on YouTube; the video starts after that.
    private var preparing = false
    private var broadcast: YouTubeBroadcast?

    // MARK: - Opening and closing

    static func open(overlayURL: URL, from host: UIViewController) {
        isOpen = true
        if #available(iOS 16.0, *) {
            host.setNeedsUpdateOfSupportedInterfaceOrientations()
        }
        let screen = LiveStreamViewController(overlayURL: overlayURL)
        screen.modalPresentationStyle = .fullScreen
        host.present(screen, animated: true)
    }

    init(overlayURL: URL) {
        // Tells the page it's drawn on the video of this screen.
        var link = URLComponents(url: overlayURL, resolvingAgainstBaseURL: false)
        // Added to the text as it is: the key must not be encoded again.
        let query = link?.percentEncodedQuery.map { $0 + "&" } ?? ""
        link?.percentEncodedQuery = query + "camera=1"
        self.overlayURL = link?.url ?? overlayURL
        let configuration = WKWebViewConfiguration()
        configuration.mediaTypesRequiringUserActionForPlayback = .all
        web = OverlayWebView(frame: CGRect(origin: .zero, size: Video.sideways), configuration: configuration)
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("Opened from LiveStreamPlugin only")
    }

    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        if UIDevice.current.userInterfaceIdiom == .pad { return .all }
        return upright ? .portrait : .landscape
    }

    override var preferredInterfaceOrientationForPresentation: UIInterfaceOrientation { .landscapeRight }
    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }

    override func viewDidLoad() {
        super.viewDidLoad()
        buildLayout()
        render()
        UIApplication.shared.isIdleTimerDisabled = true
        loadOverlay()
        watchSystem()
        startTimers()
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        Task { await startCamera() }
    }

    private func leaveTapped() {
        if state == .idle { leave() } else { confirmStop(leaving: true) }
    }

    private func leave() {
        guard !closed else { return }
        closed = true
        endLive()
        timers.forEach { $0.invalidate() }
        timers.removeAll()
        observers.forEach(NotificationCenter.default.removeObserver(_:))
        observers.removeAll()
        web.navigationDelegate = nil
        web.stopLoading()
        UIApplication.shared.isIdleTimerDisabled = false
        // While the camera is still starting, startCamera() stops it at its end.
        if !cameraStarting {
            Task { await stopCamera() }
        }
        let host = presentingViewController
        host?.dismiss(animated: true) {
            Self.isOpen = false
            if #available(iOS 16.0, *) {
                host?.setNeedsUpdateOfSupportedInterfaceOrientations()
            }
        }
    }

    // MARK: - Layout

    private func buildLayout() {
        view.backgroundColor = .black

        // Behind the controls and hidden from view by the cover: the page has
        // to be part of the screen for its animations to run.
        web.isOpaque = false
        web.backgroundColor = .clear
        web.underPageBackgroundColor = .clear
        web.scrollView.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.isScrollEnabled = false
        web.isUserInteractionEnabled = false
        web.accessibilityElementsHidden = true
        web.navigationDelegate = self
        webBox.addSubview(web)
        view.addSubview(webBox)

        let cover = UIView()
        cover.backgroundColor = .black
        fill(cover)

        // Shows the whole video, whatever its shape (viewDidLayoutSubviews).
        preview.videoGravity = .resizeAspect
        preview.backgroundColor = .black
        preview.preferredFramesPerSecond = Int(Video.fps)
        fill(preview)
        preview.addGestureRecognizer(UIPinchGestureRecognizer(target: self, action: #selector(pinched(_:))))
        preview.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(tapped(_:))))

        top.spacing = 10
        top.alignment = .center
        side.axis = .vertical
        side.spacing = 12
        notice.isHidden = true
        notice.textAlignment = .center
        notice.numberOfLines = 0

        let safe = view.safeAreaLayoutGuide
        for box in [top, side, notice] {
            box.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(box)
        }
        NSLayoutConstraint.activate([
            top.topAnchor.constraint(equalTo: safe.topAnchor, constant: 12),
            top.leadingAnchor.constraint(equalTo: safe.leadingAnchor, constant: 12),
            top.trailingAnchor.constraint(lessThanOrEqualTo: safe.trailingAnchor, constant: -12),
            notice.topAnchor.constraint(equalTo: top.bottomAnchor, constant: 10),
            notice.centerXAnchor.constraint(equalTo: safe.centerXAnchor),
            notice.leadingAnchor.constraint(greaterThanOrEqualTo: safe.leadingAnchor, constant: 12)
        ])
        sidewaysLayout = [
            side.trailingAnchor.constraint(equalTo: safe.trailingAnchor, constant: -12),
            side.centerYAnchor.constraint(equalTo: safe.centerYAnchor),
            notice.trailingAnchor.constraint(lessThanOrEqualTo: side.leadingAnchor, constant: -12)
        ]
        // Over the bottom of the video, where YouTube puts its chat anyway.
        uprightLayout = [
            side.centerXAnchor.constraint(equalTo: safe.centerXAnchor),
            side.bottomAnchor.constraint(equalTo: safe.bottomAnchor, constant: -12),
            notice.trailingAnchor.constraint(lessThanOrEqualTo: safe.trailingAnchor, constant: -12)
        ]
        arrange()
    }

    /// Puts the buttons where they belong for a sideways or an upright video.
    private func arrange() {
        NSLayoutConstraint.deactivate(upright ? sidewaysLayout : uprightLayout)
        labels.axis = upright ? .vertical : .horizontal
        labels.alignment = upright ? .leading : .center
        labels.spacing = upright ? 6 : 10
        tools.axis = upright ? .horizontal : .vertical
        tools.spacing = upright ? 6 : 12
        NSLayoutConstraint.activate(upright ? uprightLayout : sidewaysLayout)
        shapeButton.configuration = Self.pill(upright ? "Sideways" : "Upright", color: Self.green)
        shapeButton.accessibilityLabel = upright ? "Make the video sideways" : "Make the video upright"
        view.setNeedsLayout()
    }

    /// A button, not the way the phone is held: many people lock the rotation.
    private func changeShape() {
        guard canChangeShape else { return }
        upright.toggle()
        // The old picture would be stretched.
        showOverlay(nil)
        let size = videoSize
        webBox.bounds = CGRect(origin: .zero, size: size)
        web.frame = webBox.bounds
        resizeVideo(to: size)
        arrange()
        if #available(iOS 16.0, *) {
            setNeedsUpdateOfSupportedInterfaceOrientations()
            view.window?.windowScene?.requestGeometryUpdate(
                .iOS(interfaceOrientations: upright ? .portrait : .landscape)
            ) { _ in }
        }
    }

    /// Turning the screen from a button needs iOS 16.
    private var canChangeShape: Bool {
        guard #available(iOS 16.0, *) else { return false }
        return state == .idle && !preparing && !resumeLive
    }

    private func resizeVideo(to size: CGSize) {
        guard let overlay else { return }
        Task { @ScreenActor [mixer] in
            mixer.screen.size = size
            overlay.size = size
        }
    }

    private func fill(_ child: UIView) {
        child.frame = view.bounds
        child.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(child)
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        // The page is always as big as the video and only looks smaller, so
        // all of it lies on the screen and gets drawn.
        let scale = min(view.bounds.width / videoSize.width, view.bounds.height / videoSize.height, 1)
        webBox.transform = CGAffineTransform(scaleX: scale, y: scale)
        webBox.center = CGPoint(x: view.bounds.midX, y: view.bounds.midY)
        // Upright: under the labels where the screen is long enough for it.
        let picture = AVMakeRect(aspectRatio: videoSize, insideRect: view.bounds)
        let below = max(0, min(top.frame.maxY + 8, view.bounds.height - picture.height))
        let frame = upright ? CGRect(x: picture.minX, y: below, width: picture.width, height: picture.height) : view.bounds
        if preview.frame != frame { preview.frame = frame }
        // Centred, so sideways it needs the room of the buttons on both sides.
        let room = max(200, view.safeAreaLayoutGuide.layoutFrame.width - (upright ? 24 : 240))
        if notice.preferredMaxLayoutWidth != room {
            notice.preferredMaxLayoutWidth = room
            notice.invalidateIntrinsicContentSize()
        }
        updateVideoOrientation()
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        // Turned upside down, the size stays the same and nothing is laid out again.
        coordinator.animate(alongsideTransition: nil) { [weak self] _ in
            self?.updateVideoOrientation()
        }
    }

    private func makeButton(_ title: String, color: UIColor, action: @escaping () -> Void) -> UIButton {
        let button = UIButton(configuration: Self.pill(title, color: color), primaryAction: UIAction { _ in action() })
        let width = button.widthAnchor.constraint(greaterThanOrEqualToConstant: 84)
        // Four next to each other on a small phone: gives way there.
        width.priority = .defaultHigh
        width.isActive = true
        button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44).isActive = true
        button.setContentCompressionResistancePriority(.required, for: .horizontal)
        return button
    }

    static func pill(_ title: String, color: UIColor) -> UIButton.Configuration {
        var look = UIButton.Configuration.filled()
        var text = AttributedString(title)
        text.font = UIFont.systemFont(ofSize: 15, weight: .bold)
        look.attributedTitle = text
        look.baseForegroundColor = .white
        look.baseBackgroundColor = color
        look.cornerStyle = .capsule
        look.background.strokeWidth = 1
        look.background.strokeColor = color == red ? UIColor.white.withAlphaComponent(0.33) : gold
        look.contentInsets = NSDirectionalEdgeInsets(top: 10, leading: 16, bottom: 10, trailing: 16)
        return look
    }

    private func showNotice(_ text: String) {
        notice.text = text
        notice.isHidden = text.isEmpty
    }

    /// Hides the notice, but only if it's still this one.
    private func clearNotice(_ text: String) {
        if notice.text == text { showNotice("") }
    }

    private func render() {
        liveButton.configuration = Self.pill(state == .idle ? "Go live" : "Stop", color: Self.red)
        liveButton.isEnabled = !preparing
        shareButton.isHidden = broadcast == nil || state == .idle
        shapeButton.isHidden = !canChangeShape
        muteButton.configuration = Self.pill(muted ? "Unmute" : "Mute", color: Self.green)
        switch state {
        case .idle:
            status.text = preparing ? "Setting up YouTube…" : "Not live"
        case .connecting:
            status.text = "Connecting…"
        case .reconnecting:
            status.text = "Connection lost. Reconnecting…"
        case .live:
            let s = Int(Date().timeIntervalSince(liveSince ?? Date()))
            status.text = String(format: "● LIVE  %d:%02d:%02d   %.1f Mbps", s / 3600, s / 60 % 60, s % 60, Double(kbps) / 1000)
        }
        status.backgroundColor = state == .live ? Self.red : Self.green
    }

    private func setState(_ next: State) {
        state = next
        render()
    }

    private func startTimers() {
        let clock = Timer(timeInterval: 1, repeats: true) { [weak self] _ in
            Task { @MainActor [weak self] in self?.render() }
        }
        let score = Timer(timeInterval: 3, repeats: true) { [weak self] _ in
            Task { @MainActor [weak self] in self?.checkScore() }
        }
        let paint = Timer(timeInterval: Self.overlayInterval, repeats: true) { [weak self] _ in
            Task { @MainActor [weak self] in self?.paintOverlay() }
        }
        timers = [clock, score, paint]
        timers.forEach { RunLoop.main.add($0, forMode: .common) }
        showScore(.connecting)
    }

    // MARK: - Stream key and stopping

    private func liveTapped() {
        guard state == .idle else {
            confirmStop(leaving: false)
            return
        }
        guard cameraReady else {
            showNotice("The camera isn't ready yet.")
            return
        }
        guard panel == nil, !preparing else { return }
        if canUseYouTube { askForTitle() } else { askForKey() }
    }

    private func askForKey() {
        let ask = StreamKeyPanel(savedKey: StreamKeyStore.load())
        ask.onCancel = { [weak self] in self?.closePanel() }
        ask.onGoLive = { [weak self, weak ask] key, remember in
            guard let self else { return }
            guard let target = StreamTarget(typed: key) else {
                ask?.showProblem("That address isn't complete. Copy the whole stream address.")
                return
            }
            if remember { StreamKeyStore.save(key) } else { StreamKeyStore.clear() }
            self.closePanel()
            self.target = target
            self.goLive()
        }
        open(ask)
        ask.focus()
    }

    private func open(_ next: CameraPanel) {
        closePanel()
        fill(next)
        panel = next
    }

    private func closePanel() {
        panel?.endEditing(true)
        panel?.removeFromSuperview()
        panel = nil
    }

    private func confirmStop(leaving: Bool) {
        let alert = UIAlertController(
            title: "Stop the live stream?",
            message: "Viewers will stop seeing the match.",
            preferredStyle: .alert
        )
        alert.addAction(UIAlertAction(title: "Keep streaming", style: .cancel))
        alert.addAction(UIAlertAction(title: "Stop", style: .destructive) { [weak self] _ in
            self?.endLive()
            if leaving { self?.leave() }
        })
        present(alert, animated: true)
    }

    // MARK: - YouTube account

    /// Test builds always offer it, so it can be tried before it's turned on.
    private var canUseYouTube: Bool {
        #if DEBUG
        return true
        #else
        return youtubeOffered
        #endif
    }

    private func askForTitle() {
        if form.title.isEmpty { form.title = matchTitle }
        let ask = YouTubePanel(form: form, account: PhoneYouTubeMemory().email)
        ask.onAnswer = { [weak self] answer, form in
            guard let self else { return }
            self.form = form
            self.closePanel()
            switch answer {
            case .cancel: break
            case .useKey: self.askForKey()
            case .chooseAccount: self.chooseAccount()
            case .signOut: self.signOut()
            case .goLive: self.goLiveOnYouTube()
            }
        }
        open(ask)
    }

    private func signIn() async throws {
        guard let window = view.window else { throw YouTubeError.notAllowed }
        try await YouTubeSignIn(window: window).start()
    }

    private func chooseAccount() {
        setPreparing(true)
        Task {
            do {
                try await signIn()
            } catch YouTubeError.notAllowed {
                // Google's page was closed: the form is there again.
            } catch {
                youtubeFailed(YouTubeError.explain(error))
                return
            }
            setPreparing(false)
            if !closed, panel == nil { askForTitle() }
        }
    }

    private func signOut() {
        setPreparing(true)
        Task {
            await YouTubeLive.shared.signOut()
            setPreparing(false)
            if !closed, panel == nil { askForTitle() }
        }
    }

    private func goLiveOnYouTube() {
        setPreparing(true)
        // Drawn by the overlay page while YouTube is being set up.
        if form.thumbnail {
            web.evaluateJavaScript("window.__cscMakeThumbnail&&window.__cscMakeThumbnail();0", completionHandler: nil)
        }
        Task {
            do {
                if PhoneYouTubeMemory().email.isEmpty { try await signIn() }
                do {
                    youtubeReady(try await createBroadcast())
                } catch YouTubeError.signInNeeded {
                    // The access ran out or was taken away: ask once more.
                    guard !closed else { return }
                    try await signIn()
                    youtubeReady(try await createBroadcast())
                }
            } catch {
                youtubeFailed(YouTubeError.explain(error))
            }
        }
    }

    private func createBroadcast() async throws -> YouTubeBroadcast {
        try await YouTubeLive.shared.create(title: form.title, unlisted: form.unlisted, forKids: form.forKids)
    }

    private func youtubeReady(_ made: YouTubeBroadcast) {
        broadcast = made
        guard !closed else {
            // The screen was closed meanwhile: nothing will ever be sent.
            endBroadcast()
            return
        }
        target = StreamTarget(typed: made.streamKey)
        setPreparing(false)
        if UIApplication.shared.applicationState == .background {
            // Starts when the app is back.
            liveSince = nil
            resumeLive = true
        } else {
            goLive()
        }
        if form.thumbnail { sendThumbnail(made) }
    }

    /// Nice to have: the match goes live without it.
    private func sendThumbnail(_ made: YouTubeBroadcast) {
        Task {
            for wait in [1, 2, 2, 2, 2] as [UInt64] {
                try? await Task.sleep(nanoseconds: wait * 1_000_000_000)
                guard !closed, broadcast == made else { return }
                // "data:image/jpeg;base64,…", or nothing while it isn't ready.
                let picture = try? await web.evaluateJavaScript("window.__cscThumbnail||''") as? String
                guard let base64 = picture?.split(separator: ",").dropFirst().first,
                      let jpeg = Data(base64Encoded: String(base64)) else { continue }
                do {
                    try await YouTubeLive.shared.setThumbnail(made.id, jpeg: jpeg)
                } catch YouTubeError.refused(403, _) {
                    showForAMoment("YouTube didn't take the thumbnail. Verify your phone number at youtube.com/verify to use your own.")
                } catch {
                    // YouTube picks a picture from the video.
                }
                return
            }
        }
    }

    private func showForAMoment(_ text: String) {
        guard !closed else { return }
        showNotice(text)
        Task {
            try? await Task.sleep(nanoseconds: 8_000_000_000)
            clearNotice(text)
        }
    }

    private func youtubeFailed(_ text: String) {
        guard !closed else { return }
        setPreparing(false)
        showNotice(text)
    }

    private func setPreparing(_ on: Bool) {
        preparing = on
        if on { showNotice("") }
        render()
    }

    /// The match is over (or never got through): ends it on YouTube too.
    private func endBroadcast() {
        guard broadcast != nil else { return }
        broadcast = nil
        finishInBackground { await YouTubeLive.shared.endOpen() }
        render()
    }

    private func shareLink() {
        guard let broadcast else { return }
        let share = UIActivityViewController(activityItems: ["Watch live: \(broadcast.link)"], applicationActivities: nil)
        // On an iPad it hangs on the button.
        share.popoverPresentationController?.sourceView = shareButton
        share.popoverPresentationController?.sourceRect = shareButton.bounds
        present(share, animated: true)
    }

    // MARK: - Camera

    private func startCamera() async {
        guard !cameraStarting, !cameraReady, !closed else { return }
        cameraStarting = true
        await prepareCamera()
        cameraStarting = false
        if closed { await stopCamera() }
    }

    private func prepareCamera() async {
        let video = await AVCaptureDevice.requestAccess(for: .video)
        let audio = await AVCaptureDevice.requestAccess(for: .audio)
        guard !closed else { return }
        guard video, audio else {
            askForPermission()
            return
        }
        guard let device = Self.findCamera(.back) ?? Self.findCamera(.front) else {
            showNotice("This device has no camera.")
            return
        }
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playAndRecord, mode: .videoRecording, options: [.defaultToSpeaker])
        try? session.setActive(true)
        await mixer.setSessionPreset(.hd1280x720)
        await mixer.setVideoMixerSettings(VideoMixerSettings(mode: .offscreen))
        overlay = await Self.addOverlay(to: mixer, size: videoSize)
        // Changed while the camera was starting.
        resizeVideo(to: videoSize)
        await mixer.setVideoOrientation(videoOrientation)
        do {
            try await mixer.attachVideo(device)
            try await mixer.attachAudio(AVCaptureDevice.default(for: .audio))
        } catch {
            showNotice("The camera couldn't start. Close other camera apps and try again.")
            return
        }
        await mixer.addOutput(preview)
        await mixer.startRunning()
        await use(device)
        cameraReady = true
        // Turned while the camera was starting.
        updateVideoOrientation()
    }

    private func stopCamera() async {
        await mixer.removeOutput(preview)
        await mixer.stopRunning()
        try? await mixer.attachVideo(nil)
        try? await mixer.attachAudio(nil)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    /// Draws a (still empty) picture the size of the video over the camera.
    @ScreenActor
    private static func addOverlay(to mixer: MediaMixer, size: CGSize) -> ImageScreenObject {
        let screen = mixer.screen
        screen.size = size
        let overlay = ImageScreenObject()
        overlay.size = size
        try? screen.addChild(overlay)
        return overlay
    }

    /// A camera with several lenses where the phone has one, so zooming in
    /// uses the zoom lens.
    private static func findCamera(_ position: AVCaptureDevice.Position) -> AVCaptureDevice? {
        let types: [AVCaptureDevice.DeviceType] = position == .back
            ? [.builtInTripleCamera, .builtInDualWideCamera, .builtInDualCamera, .builtInWideAngleCamera]
            : [.builtInWideAngleCamera]
        for type in types {
            if let device = AVCaptureDevice.default(type, for: .video, position: position) { return device }
        }
        return nil
    }

    /// Steady 30 pictures a second, and the normal "1x" view to start with.
    private func use(_ device: AVCaptureDevice) async {
        camera = device
        try? await mixer.configuration(video: 0) { unit in
            try unit.setFrameRate(Video.fps)
        }
        setZoom(normalZoom(of: device))
    }

    /// On phones with an ultra-wide lens, 1 is that lens and the normal lens
    /// starts at the first switch-over point.
    private func normalZoom(of device: AVCaptureDevice) -> CGFloat {
        switch device.deviceType {
        case .builtInTripleCamera, .builtInDualWideCamera:
            return device.virtualDeviceSwitchOverVideoZoomFactors.first.map { CGFloat($0.doubleValue) } ?? 1
        default:
            return 1
        }
    }

    private func setZoom(_ value: CGFloat) {
        guard let camera, (try? camera.lockForConfiguration()) != nil else { return }
        let most = min(camera.maxAvailableVideoZoomFactor, normalZoom(of: camera) * 10)
        camera.videoZoomFactor = max(camera.minAvailableVideoZoomFactor, min(value, most))
        camera.unlockForConfiguration()
    }

    @objc private func pinched(_ gesture: UIPinchGestureRecognizer) {
        guard cameraReady, let camera else { return }
        if gesture.state == .began { zoomAtPinchStart = camera.videoZoomFactor }
        setZoom(zoomAtPinchStart * gesture.scale)
    }

    /// Tap to focus (and set the brightness) on that spot.
    @objc private func tapped(_ gesture: UITapGestureRecognizer) {
        guard cameraReady, let camera else { return }
        let picture = AVMakeRect(aspectRatio: videoSize, insideRect: preview.bounds)
        let tap = gesture.location(in: preview)
        guard picture.contains(tap), (try? camera.lockForConfiguration()) != nil else { return }
        let point = sensorPoint(
            x: (tap.x - picture.minX) / picture.width,
            y: (tap.y - picture.minY) / picture.height,
            front: camera.position == .front
        )
        if camera.isFocusPointOfInterestSupported, camera.isFocusModeSupported(.continuousAutoFocus) {
            camera.focusPointOfInterest = point
            camera.focusMode = .continuousAutoFocus
        }
        if camera.isExposurePointOfInterestSupported, camera.isExposureModeSupported(.continuousAutoExposure) {
            camera.exposurePointOfInterest = point
            camera.exposureMode = .continuousAutoExposure
        }
        camera.unlockForConfiguration()
    }

    /// Focus points are measured on the sensor, which lies "landscape right"
    /// for the back camera and "landscape left" for the front one.
    private func sensorPoint(x: CGFloat, y: CGFloat, front: Bool) -> CGPoint {
        let point: CGPoint
        switch videoOrientation {
        case .landscapeLeft: point = CGPoint(x: 1 - x, y: 1 - y)
        case .portrait: point = CGPoint(x: y, y: 1 - x)
        case .portraitUpsideDown: point = CGPoint(x: 1 - y, y: x)
        default: point = CGPoint(x: x, y: y)
        }
        return front ? CGPoint(x: 1 - point.x, y: 1 - point.y) : point
    }

    private var videoOrientation: AVCaptureVideoOrientation {
        switch view.window?.windowScene?.interfaceOrientation {
        case .landscapeLeft: return .landscapeLeft
        case .portrait: return .portrait
        case .portraitUpsideDown: return .portraitUpsideDown
        default: return .landscapeRight
        }
    }

    private func updateVideoOrientation() {
        guard cameraReady else { return }
        let orientation = videoOrientation
        Task { await mixer.setVideoOrientation(orientation) }
    }

    private func flip() {
        guard cameraReady, !switchingCamera, let current = camera,
              let next = Self.findCamera(current.position == .back ? .front : .back) else { return }
        switchingCamera = true
        Task {
            do {
                try await mixer.attachVideo(next)
                await use(next)
            } catch {
                try? await mixer.attachVideo(current)
                await use(current)
            }
            switchingCamera = false
        }
    }

    private func toggleMute() {
        muted.toggle()
        render()
        let muted = muted
        Task {
            var settings = await mixer.audioMixerSettings
            settings.isMuted = muted
            await mixer.setAudioMixerSettings(settings)
        }
    }

    private func askForPermission() {
        let text = "Allow Camera and Microphone for this app in Settings to go live."
        showNotice(text)
        let alert = UIAlertController(title: "Camera and microphone", message: text, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Not now", style: .cancel))
        alert.addAction(UIAlertAction(title: "Open Settings", style: .default) { _ in
            if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
        })
        present(alert, animated: true)
    }

    // MARK: - Streaming

    private func goLive() {
        kbps = 0
        liveSince = nil
        showNotice("")
        setState(.connecting)
        connect()
    }

    private func endLive() {
        stopSending()
        endBroadcast()
    }

    /// The live stream on YouTube stays open.
    private func stopSending() {
        resumeLive = false
        attempt += 1
        disconnect()
        setState(.idle)
    }

    /// Every try gets a new connection: nothing old is left waiting in it.
    private func connect() {
        guard let target else { return }
        attempt += 1
        let id = attempt
        disconnect()
        let connection = RTMPConnection(requestTimeout: 5000)
        let stream = RTMPStream(connection: connection)
        self.connection = connection
        self.stream = stream
        let bitrate = StreamBitrate(maximum: Video.bitrate, audio: Video.audioBitrate) { [weak self] kbps, lost in
            Task { @MainActor [weak self] in
                guard let self, self.attempt == id else { return }
                self.kbps = kbps
                if lost { self.connectionLost(id) }
            }
        }
        Task { [self] in
            let events = await connection.status
            guard attempt == id else { return }
            statusWatcher = Task { [weak self] in
                for await event in events where event.code == RTMPConnection.Code.connectClosed.rawValue
                    || event.code == RTMPConnection.Code.connectFailed.rawValue {
                    self?.connectionLost(id)
                }
            }
            do {
                try await stream.setVideoSettings(VideoCodecSettings(
                    videoSize: videoSize,
                    bitRate: Video.bitrate,
                    profileLevel: kVTProfileLevel_H264_Main_AutoLevel as String,
                    maxKeyFrameIntervalDuration: 2,
                    allowFrameReordering: false,
                    expectedFrameRate: Video.fps
                ))
                try await stream.setAudioSettings(AudioCodecSettings(bitRate: Video.audioBitrate))
                await stream.setBitRateStrategy(bitrate)
                await mixer.addOutput(stream)
                _ = try await connection.connect(target.server)
                if attempt == id {
                    _ = try await stream.publish(target.name)
                }
                if attempt == id {
                    if liveSince == nil { liveSince = Date() }
                    setState(.live)
                }
            } catch {
                connectionLost(id)
            }
            // Stopped or lost while it was still connecting: leave nothing open.
            if attempt != id {
                await mixer.removeOutput(stream)
                try? await connection.close()
            }
        }
    }

    private func disconnect() {
        statusWatcher?.cancel()
        statusWatcher = nil
        guard let connection, let stream else { return }
        self.connection = nil
        self.stream = nil
        // Lets YouTube know the video has ended.
        finishInBackground { [mixer] in
            await mixer.removeOutput(stream)
            try? await connection.close()
        }
    }

    /// Also done when the app is just being put away.
    private func finishInBackground(_ job: @escaping () async -> Void) {
        var work = UIBackgroundTaskIdentifier.invalid
        work = UIApplication.shared.beginBackgroundTask {
            UIApplication.shared.endBackgroundTask(work)
            work = .invalid
        }
        Task {
            await job()
            if work != .invalid { UIApplication.shared.endBackgroundTask(work) }
            work = .invalid
        }
    }

    private func connectionLost(_ id: Int) {
        guard id == attempt, state != .idle else { return }
        attempt += 1
        disconnect()
        // Refused straight away: usually a wrong key. While live: keep trying,
        // mobile internet at a ground comes and goes.
        guard let liveSince, Date().timeIntervalSince(liveSince) >= Self.refusedWithin else {
            let withKey = broadcast == nil
            endLive()
            showNotice(withKey ? "Couldn't connect. Check the internet and the stream key." : "Couldn't connect. Check the internet and try again.")
            return
        }
        kbps = 0
        setState(.reconnecting)
        let waiting = attempt
        Task {
            try? await Task.sleep(nanoseconds: Self.retryAfter)
            if attempt == waiting, state == .reconnecting { connect() }
        }
    }

    // MARK: - Score overlay

    private func loadOverlay() {
        overlayReady = false
        guard !adsBlocked, let store = WKContentRuleListStore.default() else {
            web.load(URLRequest(url: overlayURL))
            return
        }
        // An ad on the page would end up in the video.
        store.compileContentRuleList(forIdentifier: "stream-no-ads", encodedContentRuleList: Self.noAds) { [weak self] rules, _ in
            guard let self, !self.closed else { return }
            if let rules, !self.adsBlocked {
                self.web.configuration.userContentController.add(rules)
                self.adsBlocked = true
            }
            // Without the rules the score still matters more.
            self.web.load(URLRequest(url: self.overlayURL))
        }
    }

    /// Google's ads and messages, and Tag Manager, which can bring ads in.
    private static let noAds = #"""
    [
      {"trigger": {"url-filter": "^https?://([^/]+\\.)?googlesyndication\\.com/"}, "action": {"type": "block"}},
      {"trigger": {"url-filter": "^https?://([^/]+\\.)?doubleclick\\.net/"}, "action": {"type": "block"}},
      {"trigger": {"url-filter": "^https?://fundingchoicesmessages\\.google\\.com/"}, "action": {"type": "block"}},
      {"trigger": {"url-filter": "^https?://www\\.googletagmanager\\.com/gtm\\.js"}, "action": {"type": "block"}}
    ]
    """#

    private func overlayBroke() {
        guard !closed, !overlayFailed else { return }
        // Never leave an old score or an error page on the stream.
        overlayFailed = true
        showOverlay(nil)
        showNotice(Self.scoreNotice)
        showScore(.connecting)
        Task {
            try? await Task.sleep(nanoseconds: Self.retryAfter)
            guard !closed else { return }
            overlayFailed = false
            loadOverlay()
        }
    }

    /// Takes a picture of the overlay page and draws it into the video.
    private func paintOverlay() {
        guard cameraReady, overlayReady, !overlayFailed,
              UIApplication.shared.applicationState != .background else { return }
        // One at a time; a picture that never came is given up after 2 seconds.
        if let snapshotStarted, Date().timeIntervalSince(snapshotStarted) < 2 { return }
        let started = Date()
        snapshotStarted = started
        let shape = upright
        let configuration = WKSnapshotConfiguration()
        configuration.rect = web.bounds
        // In points; the picture comes out at this times the screen's scale.
        configuration.snapshotWidth = NSNumber(value: Double(videoSize.width / traitCollection.displayScale))
        configuration.afterScreenUpdates = false
        web.takeSnapshot(with: configuration) { [weak self] image, _ in
            guard let self, self.snapshotStarted == started else { return }
            self.snapshotStarted = nil
            guard self.overlayReady, !self.overlayFailed, self.upright == shape, let picture = image?.cgImage else { return }
            self.showOverlay(CIImage(cgImage: picture))
        }
    }

    private func showOverlay(_ picture: CIImage?) {
        guard let overlay else { return }
        Task { @ScreenActor in
            overlay.ciImage = picture
        }
    }

    /// Every few seconds: ask the overlay page how the score is doing.
    private func checkScore() {
        web.evaluateJavaScript("JSON.stringify(window.__cscOverlay||null)") { [weak self] result, _ in
            guard let self else { return }
            if let text = result as? String, text != "null" { self.overlayReady = true }
            if let youtube = YouTubeOffer.from(json: result as? String) {
                self.youtubeOffered = youtube.offered
                self.matchTitle = youtube.title
                (self.panel as? YouTubePanel)?.suggest(title: youtube.title)
            }
            self.showScore(self.overlayFailed ? .connecting : ScoreStatus.from(json: result as? String))
        }
    }

    private func showScore(_ score: ScoreStatus) {
        scoreStatus.text = score.text
        scoreStatus.backgroundColor = score.good ? Self.green : Self.orange
    }

    // MARK: - Heat, calls and the background

    private func watchSystem() {
        watch(ProcessInfo.thermalStateDidChangeNotification) { $0.checkHeat() }
        watch(UIApplication.didEnterBackgroundNotification) { $0.wentToBackground() }
        watch(UIApplication.willEnterForegroundNotification) { $0.cameBack() }
        watch(.AVCaptureSessionWasInterrupted) { screen in
            // Going to the background counts as well; nobody sees the notice then.
            guard UIApplication.shared.applicationState != .background else { return }
            screen.showNotice(Self.pausedNotice)
        }
        watch(.AVCaptureSessionInterruptionEnded) { $0.clearNotice(Self.pausedNotice) }
        checkHeat()
    }

    private func watch(_ name: Notification.Name, _ action: @escaping @MainActor @Sendable (LiveStreamViewController) -> Void) {
        observers.append(NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) { [weak self] _ in
            Task { @MainActor [weak self] in
                if let self { action(self) }
            }
        })
    }

    private func checkHeat() {
        switch ProcessInfo.processInfo.thermalState {
        case .serious, .critical: showNotice(Self.hotNotice)
        default: clearNotice(Self.hotNotice)
        }
    }

    /// iOS turns the camera off in the background, so the stream stops too.
    private func wentToBackground() {
        guard state != .idle else { return }
        stopSending()
        resumeLive = true
    }

    private func cameBack() {
        clearNotice(Self.pausedNotice)
        guard resumeLive, !closed else { return }
        resumeLive = false
        if liveSince == nil {
            goLive()
        } else {
            setState(.reconnecting)
            connect()
        }
    }
}

// MARK: - The overlay page

extension LiveStreamViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard navigationAction.targetFrame?.isMainFrame ?? true else { return .allow }
        return liveStreamOverlayURL(navigationAction.request.url?.absoluteString) == nil ? .cancel : .allow
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse) async -> WKNavigationResponsePolicy {
        guard navigationResponse.isForMainFrame,
              let response = navigationResponse.response as? HTTPURLResponse,
              response.statusCode >= 400 else { return .allow }
        overlayBroke()
        return .cancel
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        clearNotice(Self.scoreNotice)
        checkScore()
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        overlayBroke()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        overlayBroke()
    }

    /// iOS closed the page to free memory. The video keeps going.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        overlayBroke()
    }
}

/// The notch must not push the score bar up in the video.
private final class OverlayWebView: WKWebView {
    override var safeAreaInsets: UIEdgeInsets { .zero }
}

// MARK: - Bitrate

/// Gets the numbers of the connection once a second from the library.
/// ("mamimum" is how the library spells it.)
private actor StreamBitrate: StreamBitRateStrategy {
    let mamimumVideoBitRate: Int
    let mamimumAudioBitRate: Int
    private var control: BitrateControl
    private let report: @Sendable (_ kbps: Int, _ lost: Bool) -> Void

    init(maximum: Int, audio: Int, report: @escaping @Sendable (_ kbps: Int, _ lost: Bool) -> Void) {
        mamimumVideoBitRate = maximum
        mamimumAudioBitRate = audio
        control = BitrateControl(maximum: maximum, audio: audio)
        self.report = report
    }

    func adjustBitrate(_ event: NetworkMonitorEvent, stream: some StreamConvertible) async {
        let numbers: NetworkMonitorReport
        let growing: Bool
        switch event {
        case .status(let report):
            numbers = report
            growing = false
        case .publishInsufficientBWOccured(let report):
            numbers = report
            growing = true
        case .reset:
            return
        }
        let change = control.update(
            sentBytes: numbers.currentBytesOutPerSecond,
            waitingBytes: numbers.currentQueueBytesOut,
            growing: growing
        )
        report(numbers.currentBytesOutPerSecond * 8 / 1000, change == .lost)
        if case .set(let bitrate) = change {
            var settings = await stream.videoSettings
            settings.bitRate = bitrate
            try? await stream.setVideoSettings(settings)
        }
    }
}

// MARK: - Small views

/// White text on a coloured pill, on one line. With `numberOfLines = 0` and a
/// `preferredMaxLayoutWidth`, long text goes on more lines. Never cut off.
private final class PillLabel: UILabel {
    private let inset = UIEdgeInsets(top: 9, left: 14, bottom: 9, right: 14)

    override init(frame: CGRect) {
        super.init(frame: frame)
        textColor = .white
        font = .monospacedDigitSystemFont(ofSize: 13, weight: .bold)
        numberOfLines = 1
        // Only if a small screen has no room for it.
        adjustsFontSizeToFitWidth = true
        minimumScaleFactor = 0.6
        layer.cornerRadius = 17
        layer.borderWidth = 1
        layer.borderColor = UIColor(red: 0xD9 / 255, green: 0xB4 / 255, blue: 0x5A / 255, alpha: 0.55).cgColor
        clipsToBounds = true
        backgroundColor = UIColor(red: 0x0F / 255, green: 0x2E / 255, blue: 0x25 / 255, alpha: 0.9)
        setContentHuggingPriority(.required, for: .horizontal)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("Not used in a storyboard")
    }

    /// Measured here: UILabel leaves the edges out of its own sum, and made the
    /// pill too narrow for its text ("Not l…").
    override var intrinsicContentSize: CGSize {
        let edges = CGSize(width: inset.left + inset.right, height: inset.top + inset.bottom)
        let wraps = numberOfLines == 0 && preferredMaxLayoutWidth > 0
        let room = wraps ? preferredMaxLayoutWidth - edges.width : CGFloat.greatestFiniteMagnitude
        let size = ((text ?? "") as NSString).boundingRect(
            with: CGSize(width: room, height: .greatestFiniteMagnitude),
            options: [.usesLineFragmentOrigin, .usesFontLeading],
            attributes: [.font: font as Any],
            context: nil
        ).size
        return CGSize(width: ceil(size.width) + edges.width + 1, height: ceil(size.height) + edges.height)
    }

    override func drawText(in rect: CGRect) {
        super.drawText(in: rect.inset(by: inset))
    }
}
