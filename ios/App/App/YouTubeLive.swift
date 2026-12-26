import Foundation

// Live streams on the user's own YouTube channel, without copying a stream
// key. The Android twin is YouTubeLive.java. No screens in here: Google's
// sign-in page is opened by YouTubeSignIn.swift.

struct YouTubeBroadcast: Equatable, Sendable {
    let id: String
    let streamKey: String

    var link: String { "https://www.youtube.com/watch?v=\(id)" }
}

enum YouTubeError: Error, Equatable {
    /// Google or YouTube said no; `reason` is its own word for why.
    case refused(status: Int, reason: String)
    /// Nobody is signed in, or the access was taken away or ran out.
    case signInNeeded
    /// The person closed Google's page or didn't allow the access.
    case notAllowed
    case offline

    /// What to tell the person filming.
    static func explain(_ error: Error) -> String {
        switch error as? YouTubeError {
        case .signInNeeded, .notAllowed:
            return "YouTube access wasn't allowed, so the match isn't live."
        case .refused(_, let reason):
            switch reason {
            case "liveStreamingNotEnabled":
                return "Live streaming isn't turned on for this YouTube channel yet. Turn it on in the YouTube app (Create → Go live). YouTube can take up to 24 hours."
            case "livePermissionBlocked":
                return "YouTube doesn't allow this channel to go live right now. Check YouTube Studio."
            case "youtubeSignupRequired":
                return "This Google account has no YouTube channel yet. Create one in the YouTube app, or choose another account."
            case "insufficientPermissions", "authError":
                return "YouTube access was refused. Try again and allow access, or use a stream key."
            default:
                return "YouTube didn't accept this (\(reason)). Try again, or use a stream key."
            }
        case .offline, nil:
            return "Couldn't reach YouTube. Check the internet and try again."
        }
    }
}

/// One visit to Google's sign-in page.
struct GoogleSignInRequest {
    /// The app's iOS OAuth client, e.g. "123-abc.apps.googleusercontent.com".
    let clientID: String
    /// Proves that the app that asked is the app that gets the answer (PKCE).
    let verifier: String
    let state: String

    static let youtube = "https://www.googleapis.com/auth/youtube"

    /// The client ID backwards; Google sends the answer to this address.
    var scheme: String { Self.reversed(clientID) }
    var redirect: String { "\(scheme):/oauth2redirect" }

    static func reversed(_ id: String) -> String {
        id.split(separator: ".").reversed().joined(separator: ".")
    }

    /// - Parameter challenge: SHA-256 of the verifier, base64url.
    func page(challenge: String) -> URL {
        var page = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        page.queryItems = [
            URLQueryItem(name: "client_id", value: clientID),
            URLQueryItem(name: "redirect_uri", value: redirect),
            URLQueryItem(name: "response_type", value: "code"),
            // The email is only shown on the phone, so people see which account it is.
            URLQueryItem(name: "scope", value: "openid email \(Self.youtube)"),
            URLQueryItem(name: "code_challenge", value: challenge),
            URLQueryItem(name: "code_challenge_method", value: "S256"),
            URLQueryItem(name: "state", value: state),
            URLQueryItem(name: "prompt", value: "select_account")
        ]
        return page.url!
    }

    /// The code in Google's answer.
    func code(from answer: URL) throws -> String {
        let items = URLComponents(url: answer, resolvingAgainstBaseURL: false)?.queryItems ?? []
        let value = { (name: String) in items.first { $0.name == name }?.value }
        guard value("state") == state, let code = value("code"), !code.isEmpty else { throw YouTubeError.notAllowed }
        return code
    }
}

/// Who is signed in, and the live stream still to be ended. Kept on this phone.
protocol YouTubeMemory: Sendable {
    var email: String { get }
    func refreshToken() -> String?
    func save(email: String, refreshToken: String)
    func forgetAccount()
    /// Still there after a crash: ended next time.
    var openID: String { get nonmutating set }
}

/// Google hands the access straight to this phone. Nothing goes through our
/// server, and nothing but live streams this app created is read or changed.
actor YouTubeLive {
    struct Addresses: Sendable {
        var token = "https://oauth2.googleapis.com/token"
        var api = "https://www.googleapis.com/youtube/v3/"
        var upload = "https://www.googleapis.com/upload/youtube/v3/thumbnails/set"
    }

    private static let titleMax = 100
    /// YouTube's limit for a thumbnail.
    private static let thumbnailMax = 2 * 1024 * 1024

    private let clientID: String
    private let memory: any YouTubeMemory
    private let addresses: Addresses
    private let waitWhileStarting: UInt64
    private let session: URLSession
    private var access: (token: String, until: Date)?
    /// The job that was asked for last; the next one starts after it.
    private var last: Task<Void, Never>?

    init(clientID: String, memory: any YouTubeMemory, addresses: Addresses = Addresses(), waitWhileStarting: UInt64 = 4_000_000_000) {
        self.clientID = clientID
        self.memory = memory
        self.addresses = addresses
        self.waitWhileStarting = waitWhileStarting
        let settings = URLSessionConfiguration.ephemeral
        settings.timeoutIntervalForRequest = 20
        session = URLSession(configuration: settings)
    }

    // MARK: - What the camera screen uses

    /// After Google's page: gets the access and remembers the account.
    func finishSignIn(_ request: GoogleSignInRequest, code: String) async throws {
        try await inTurn { try await self.exchange(request, code) }
    }

    func signOut() async {
        try? await inTurn {
            // Afterwards it could no longer be ended.
            await self.end()
            await self.forget()
        }
    }

    func create(title: String, unlisted: Bool, forKids: Bool) async throws -> YouTubeBroadcast {
        try await inTurn { try await self.make(title, unlisted, forKids) }
    }

    /// Ends the live stream this app started last, if it's still open.
    func endOpen() async {
        try? await inTurn { await self.end() }
    }

    /// The picture people see before they open the stream (a JPEG).
    func setThumbnail(_ id: String, jpeg: Data) async throws {
        guard !jpeg.isEmpty, jpeg.count <= Self.thumbnailMax else { return }
        try await inTurn { try await self.upload(id, jpeg) }
    }

    /// One at a time, and going on when the camera screen has been closed.
    private func inTurn<T: Sendable>(_ work: @escaping @Sendable () async throws -> T) async throws -> T {
        let before = last
        let job = Task {
            await before?.value
            return try await work()
        }
        last = Task { _ = try? await job.value }
        return try await job.value
    }

    // MARK: - Access

    private func exchange(_ request: GoogleSignInRequest, _ code: String) async throws {
        let answer = try await token([
            "grant_type": "authorization_code",
            "code": code,
            "client_id": request.clientID,
            "redirect_uri": request.redirect,
            "code_verifier": request.verifier
        ])
        // Google lets people untick the YouTube part.
        let allowed = (answer["scope"] as? String ?? "").split(separator: " ").map(String.init)
        guard allowed.contains(GoogleSignInRequest.youtube) else {
            throw YouTubeError.refused(status: 403, reason: "insufficientPermissions")
        }
        guard let refresh = answer["refresh_token"] as? String, let token = answer["access_token"] as? String else {
            throw YouTubeError.refused(status: 200, reason: "noAccess")
        }
        // With the old account's access, before it is replaced.
        await end()
        memory.save(email: Self.email(in: answer["id_token"] as? String), refreshToken: refresh)
        keep(token, answer)
    }

    private func accessToken() async throws -> String {
        if let access, access.until > Date() { return access.token }
        guard let refresh = memory.refreshToken() else { throw YouTubeError.signInNeeded }
        do {
            let answer = try await token(["grant_type": "refresh_token", "refresh_token": refresh, "client_id": clientID])
            guard let token = answer["access_token"] as? String else { throw YouTubeError.signInNeeded }
            keep(token, answer)
            return token
        } catch YouTubeError.refused(_, "invalid_grant") {
            // Taken away in the Google account, or not used for months.
            forget()
            throw YouTubeError.signInNeeded
        }
    }

    private func keep(_ token: String, _ answer: [String: Any]) {
        let seconds = (answer["expires_in"] as? NSNumber)?.doubleValue ?? 0
        access = (token, Date().addingTimeInterval(seconds - 120))
    }

    private func forget() {
        access = nil
        memory.forgetAccount()
    }

    private func token(_ fields: [String: String]) async throws -> [String: Any] {
        let body = fields.map { "\($0.key)=\(Self.escape($0.value))" }.joined(separator: "&")
        return try await http("POST", addresses.token, Data(body.utf8), type: "application/x-www-form-urlencoded").body
    }

    /// The email in Google's ID token. It came straight from Google over
    /// https and is only shown, so its signature isn't checked.
    static func email(in idToken: String?) -> String {
        let parts = (idToken ?? "").split(separator: ".")
        guard parts.count == 3 else { return "" }
        var text = parts[1].replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        while text.count % 4 != 0 { text += "=" }
        let claims = Data(base64Encoded: text).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
        return claims?["email"] as? String ?? ""
    }

    // MARK: - Live streams

    private func make(_ title: String, _ unlisted: Bool, _ forKids: Bool) async throws -> YouTubeBroadcast {
        await end()
        let stream = try await call("POST", "liveStreams?part=snippet,cdn", [
            "snippet": ["title": "Cricket Score Counter"],
            "cdn": ["ingestionType": "rtmp", "resolution": "720p", "frameRate": "30fps"]
        ])
        let ingestion = (stream.body["cdn"] as? [String: Any])?["ingestionInfo"] as? [String: Any]
        guard let streamID = stream.body["id"] as? String, let key = ingestion?["streamName"] as? String else {
            throw YouTubeError.refused(status: 200, reason: "noStreamKey")
        }
        // By YouTube's clock: a start time in the past is refused, and a
        // phone's own clock can be wrong. It starts when the video arrives.
        let start = ISO8601DateFormatter().string(from: (stream.time ?? Date()).addingTimeInterval(30))
        let broadcast = try await call("POST", "liveBroadcasts?part=snippet,status,contentDetails", [
            "snippet": ["title": Self.cleanTitle(title), "scheduledStartTime": start],
            "status": ["privacyStatus": unlisted ? "unlisted" : "public", "selfDeclaredMadeForKids": forKids] as [String: Any],
            // Not ended by YouTube when the video stops: mobile internet at a
            // ground comes and goes, and the match goes on.
            "contentDetails": [
                "enableAutoStart": true,
                "enableAutoStop": false,
                "monitorStream": ["enableMonitorStream": false]
            ] as [String: Any]
        ])
        guard let id = broadcast.body["id"] as? String else {
            throw YouTubeError.refused(status: 200, reason: "noBroadcast")
        }
        memory.openID = id
        do {
            _ = try await call("POST", "liveBroadcasts/bind?part=id&id=\(Self.escape(id))&streamId=\(Self.escape(streamID))")
        } catch {
            await end()
            throw error
        }
        return YouTubeBroadcast(id: id, streamKey: key)
    }

    /// One that never went live is removed, so no empty stream stays on the
    /// channel. If it doesn't work out now it is tried again before the next.
    private func end() async {
        let id = memory.openID
        guard !id.isEmpty else { return }
        do {
            for _ in 0..<4 {
                let found = try await call("GET", "liveBroadcasts?part=status&id=\(Self.escape(id))")
                let item = (found.body["items"] as? [[String: Any]])?.first
                let status = (item?["status"] as? [String: Any])?["lifeCycleStatus"] as? String ?? ""
                if status == "created" || status == "ready" {
                    _ = try await call("DELETE", "liveBroadcasts?id=\(Self.escape(id))")
                } else if status == "live" || status == "testing" {
                    _ = try await call("POST", "liveBroadcasts/transition?broadcastStatus=complete&part=id&id=\(Self.escape(id))")
                } else if status.hasSuffix("Starting") {
                    // Can't be ended while it is starting.
                    try await Task.sleep(nanoseconds: waitWhileStarting)
                    continue
                }
                // Gone or complete already otherwise.
                memory.openID = ""
                return
            }
        } catch {
            // Tried again before the next live stream.
        }
    }

    private func upload(_ id: String, _ jpeg: Data) async throws {
        let address = addresses.upload + "?uploadType=media&videoId=" + Self.escape(id)
        _ = try await send("POST", address, jpeg, type: "image/jpeg")
    }

    static func cleanTitle(_ title: String) -> String {
        // YouTube refuses these two characters.
        var clean = title.replacingOccurrences(of: "<", with: " ")
            .replacingOccurrences(of: ">", with: " ")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        // Whole characters, so never through the middle of an emoji.
        while clean.utf16.count > titleMax { clean.removeLast() }
        return clean.isEmpty ? "Live cricket" : clean
    }

    // MARK: - Requests

    private typealias Answer = (body: [String: Any], time: Date?)

    private func call(_ method: String, _ path: String, _ body: [String: Any]? = nil) async throws -> Answer {
        let data = try body.map { try JSONSerialization.data(withJSONObject: $0) } ?? Data()
        return try await send(method, addresses.api + path, data, type: "application/json; charset=utf-8")
    }

    private func send(_ method: String, _ address: String, _ data: Data, type: String) async throws -> Answer {
        let token = try await accessToken()
        do {
            return try await http(method, address, data, type: type, token: token)
        } catch YouTubeError.refused(401, _) {
            // Taken away on Google's side while the phone still had this one.
            access = nil
            return try await http(method, address, data, type: type, token: try await accessToken())
        }
    }

    private func http(_ method: String, _ address: String, _ data: Data, type: String, token: String? = nil) async throws -> Answer {
        guard let url = URL(string: address) else { throw YouTubeError.offline }
        var request = URLRequest(url: url)
        request.httpMethod = method
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if method == "POST" {
            request.httpBody = data
            request.setValue(type, forHTTPHeaderField: "Content-Type")
        }
        let answer: (Data, URLResponse)
        do {
            answer = try await session.data(for: request)
        } catch {
            throw YouTubeError.offline
        }
        guard let response = answer.1 as? HTTPURLResponse else { throw YouTubeError.offline }
        let body = (try? JSONSerialization.jsonObject(with: answer.0)) as? [String: Any] ?? [:]
        guard response.statusCode < 400 else {
            throw YouTubeError.refused(status: response.statusCode, reason: Self.reason(in: body))
        }
        return (body, response.value(forHTTPHeaderField: "Date").flatMap(Self.time))
    }

    /// YouTube: {error: {errors: [{reason}]}}. Google's sign-in: {error: "…"}.
    private static func reason(in body: [String: Any]) -> String {
        if let word = body["error"] as? String { return word }
        let errors = (body["error"] as? [String: Any])?["errors"] as? [[String: Any]]
        return errors?.first?["reason"] as? String ?? "unknown"
    }

    private static func time(_ header: String) -> Date? {
        let format = DateFormatter()
        format.locale = Locale(identifier: "en_US_POSIX")
        format.timeZone = TimeZone(identifier: "GMT")
        format.dateFormat = "EEE, dd MMM yyyy HH:mm:ss zzz"
        return format.date(from: header)
    }

    private static func escape(_ text: String) -> String {
        let plain = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~")
        return text.addingPercentEncoding(withAllowedCharacters: plain) ?? ""
    }
}
