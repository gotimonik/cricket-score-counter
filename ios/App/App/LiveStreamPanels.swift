import UIKit

/// A form over the camera picture: a title with a close button, the fields,
/// and the buttons. Two columns when the phone is sideways, one when it's
/// upright. Sits above the keyboard and scrolls where it doesn't fit.
class CameraPanel: UIView {
    fileprivate static let green = UIColor(red: 0x0F / 255, green: 0x2E / 255, blue: 0x25 / 255, alpha: 1)
    fileprivate static let red = UIColor(red: 0xD3 / 255, green: 0x2F / 255, blue: 0x2F / 255, alpha: 1)
    fileprivate static let gold = UIColor(red: 0xF1 / 255, green: 0xD6 / 255, blue: 0x8A / 255, alpha: 1)
    /// The boxes around the settings, a little lighter than the form.
    fileprivate static let box = UIColor.white.withAlphaComponent(0.09)

    private let columns = UIStackView()
    private let buttons = UIStackView()
    private var mainButton: UIButton?
    private var otherButton: UIButton?
    private var widthLimit: NSLayoutConstraint?
    private var wide: Bool?

    fileprivate func build(
        title: String,
        left: [UIView],
        right: [UIView],
        main: UIButton,
        other: UIButton? = nil,
        close: @escaping () -> Void
    ) {
        backgroundColor = UIColor.black.withAlphaComponent(0.6)
        mainButton = main
        otherButton = other

        let heading = Self.label(title, size: 20, weight: .bold)
        Self.giveWay(heading)
        let header = UIStackView(arrangedSubviews: [heading, Self.closeButton(close)])
        header.alignment = .center
        header.spacing = 12

        for views in [left, right] where !views.isEmpty {
            let column = UIStackView(arrangedSubviews: views)
            column.axis = .vertical
            column.spacing = 12
            columns.addArrangedSubview(column)
        }
        columns.spacing = 12
        buttons.spacing = 10
        buttons.distribution = .fillEqually

        let content = UIStackView(arrangedSubviews: [header, columns, buttons])
        content.axis = .vertical
        content.spacing = 14
        content.isLayoutMarginsRelativeArrangement = true
        content.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 14, leading: 18, bottom: 18, trailing: 18)
        content.backgroundColor = Self.green
        content.layer.cornerRadius = 20
        content.layer.borderWidth = 1
        content.layer.borderColor = Self.gold.withAlphaComponent(0.35).cgColor

        let scroll = UIScrollView()
        scroll.contentInsetAdjustmentBehavior = .never
        scroll.keyboardDismissMode = .interactive
        for view in [scroll, content] { view.translatesAutoresizingMaskIntoConstraints = false }
        addSubview(scroll)
        scroll.addSubview(content)
        let page = scroll.contentLayoutGuide
        let frame = scroll.frameLayoutGuide
        let fullWidth = content.widthAnchor.constraint(equalTo: frame.widthAnchor, constant: -16)
        fullWidth.priority = .defaultHigh
        let limit = content.widthAnchor.constraint(lessThanOrEqualToConstant: 440)
        widthLimit = limit
        // In the middle where there is room; otherwise the page is longer and scrolls.
        let pageHeight = page.heightAnchor.constraint(equalTo: frame.heightAnchor)
        pageHeight.priority = .defaultLow
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: safeAreaLayoutGuide.topAnchor),
            scroll.leadingAnchor.constraint(equalTo: safeAreaLayoutGuide.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: safeAreaLayoutGuide.trailingAnchor),
            scroll.bottomAnchor.constraint(equalTo: keyboardLayoutGuide.topAnchor),
            page.widthAnchor.constraint(equalTo: frame.widthAnchor),
            page.heightAnchor.constraint(greaterThanOrEqualTo: frame.heightAnchor),
            pageHeight,
            content.topAnchor.constraint(greaterThanOrEqualTo: page.topAnchor, constant: 8),
            content.bottomAnchor.constraint(lessThanOrEqualTo: page.bottomAnchor, constant: -8),
            content.centerYAnchor.constraint(equalTo: page.centerYAnchor),
            content.centerXAnchor.constraint(equalTo: page.centerXAnchor),
            fullWidth,
            limit
        ])
    }

    override func layoutSubviews() {
        arrange(wide: bounds.width > bounds.height)
        super.layoutSubviews()
    }

    private func arrange(wide now: Bool) {
        guard now != wide else { return }
        wide = now
        widthLimit?.constant = now ? 700 : 440
        columns.axis = now ? .horizontal : .vertical
        columns.distribution = now ? .fillEqually : .fill
        columns.alignment = now ? .top : .fill
        buttons.axis = now ? .horizontal : .vertical
        // The red one is where the thumb is: on the right, or on top.
        let order = now ? [otherButton, mainButton] : [mainButton, otherButton]
        for button in order.compactMap({ $0 }) {
            buttons.removeArrangedSubview(button)
            buttons.addArrangedSubview(button)
        }
    }

    fileprivate static func label(_ text: String, size: CGFloat, weight: UIFont.Weight) -> UILabel {
        let label = UILabel()
        label.text = text
        label.font = .systemFont(ofSize: size, weight: weight)
        label.textColor = .white
        label.numberOfLines = 0
        return label
    }

    /// Takes the room that is left, and more lines when that isn't enough.
    fileprivate static func giveWay(_ view: UIView) {
        view.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        view.setContentHuggingPriority(UILayoutPriority(1), for: .horizontal)
    }

    /// Settings under each other in one box, with a thin line between them.
    fileprivate static func options(_ rows: [UIView]) -> UIView {
        let stack = UIStackView()
        stack.axis = .vertical
        stack.backgroundColor = box
        stack.layer.cornerRadius = 14
        for (index, row) in rows.enumerated() {
            if index > 0 {
                let line = UIView()
                line.backgroundColor = UIColor.white.withAlphaComponent(0.12)
                line.heightAnchor.constraint(equalToConstant: 1).isActive = true
                stack.addArrangedSubview(line)
            }
            stack.addArrangedSubview(row)
        }
        return stack
    }

    /// Text on the left, switch on the right, as in the phone's own settings.
    fileprivate static func option(_ control: UISwitch, _ text: String, _ detail: String = "") -> UIView {
        control.accessibilityLabel = detail.isEmpty ? text : "\(text). \(detail)"
        let texts = UIStackView(arrangedSubviews: [label(text, size: 15, weight: .semibold)])
        texts.axis = .vertical
        texts.spacing = 1
        if !detail.isEmpty {
            let small = label(detail, size: 12, weight: .regular)
            small.textColor = UIColor.white.withAlphaComponent(0.75)
            texts.addArrangedSubview(small)
        }
        let row = UIView()
        for view in [texts, control] {
            view.translatesAutoresizingMaskIntoConstraints = false
            row.addSubview(view)
        }
        control.setContentHuggingPriority(.required, for: .horizontal)
        control.setContentCompressionResistancePriority(.required, for: .horizontal)
        NSLayoutConstraint.activate([
            row.heightAnchor.constraint(greaterThanOrEqualToConstant: 48),
            texts.leadingAnchor.constraint(equalTo: row.leadingAnchor, constant: 14),
            texts.centerYAnchor.constraint(equalTo: row.centerYAnchor),
            texts.topAnchor.constraint(greaterThanOrEqualTo: row.topAnchor, constant: 7),
            texts.bottomAnchor.constraint(lessThanOrEqualTo: row.bottomAnchor, constant: -7),
            texts.trailingAnchor.constraint(equalTo: control.leadingAnchor, constant: -12),
            control.trailingAnchor.constraint(equalTo: row.trailingAnchor, constant: -14),
            control.centerYAnchor.constraint(equalTo: row.centerYAnchor)
        ])
        return row
    }

    /// A big button, as wide as its place.
    fileprivate static func button(_ title: String, symbol: String, red isRed: Bool = false, _ action: @escaping () -> Void) -> UIButton {
        var look = UIButton.Configuration.filled()
        var text = AttributedString(title)
        text.font = UIFont.systemFont(ofSize: 16, weight: .bold)
        look.attributedTitle = text
        look.titleAlignment = .center
        look.image = UIImage(systemName: symbol)
        look.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize: 15, weight: .bold)
        look.imagePadding = 8
        look.baseForegroundColor = .white
        look.baseBackgroundColor = isRed ? red : UIColor.white.withAlphaComponent(0.16)
        look.cornerStyle = .capsule
        let button = UIButton(configuration: look, primaryAction: UIAction { _ in action() })
        button.heightAnchor.constraint(greaterThanOrEqualToConstant: 48).isActive = true
        return button
    }

    private static func closeButton(_ action: @escaping () -> Void) -> UIButton {
        var look = UIButton.Configuration.filled()
        look.image = UIImage(systemName: "xmark")
        look.preferredSymbolConfigurationForImage = UIImage.SymbolConfiguration(pointSize: 13, weight: .bold)
        look.baseForegroundColor = .white
        look.baseBackgroundColor = UIColor.white.withAlphaComponent(0.16)
        look.cornerStyle = .capsule
        let button = UIButton(configuration: look, primaryAction: UIAction { _ in action() })
        button.accessibilityLabel = "Close"
        button.widthAnchor.constraint(equalToConstant: 40).isActive = true
        button.heightAnchor.constraint(equalToConstant: 40).isActive = true
        return button
    }

    fileprivate static func field(_ hint: String, text: String) -> UITextField {
        let field = UITextField()
        field.text = text
        field.font = .systemFont(ofSize: 16, weight: .semibold)
        // A long match name gets smaller instead of being cut off.
        field.adjustsFontSizeToFitWidth = true
        field.minimumFontSize = 11
        field.backgroundColor = .white
        field.textColor = .black
        field.layer.cornerRadius = 14
        field.leftView = UIView(frame: CGRect(x: 0, y: 0, width: 14, height: 1))
        field.leftViewMode = .always
        field.rightView = UIView(frame: CGRect(x: 0, y: 0, width: 10, height: 1))
        field.rightViewMode = .unlessEditing
        field.attributedPlaceholder = NSAttributedString(string: hint, attributes: [.foregroundColor: UIColor.darkGray])
        field.clearButtonMode = .whileEditing
        field.heightAnchor.constraint(equalToConstant: 48).isActive = true
        return field
    }
}

/// Asks for the stream key.
final class StreamKeyPanel: CameraPanel, UITextFieldDelegate {
    var onCancel: (() -> Void)?
    var onGoLive: ((_ key: String, _ remember: Bool) -> Void)?

    private let field: UITextField
    private let remember = UISwitch()
    private let message = CameraPanel.label(
        "YouTube Studio → Create → Go live → Stream → copy the stream key. Keep it private.",
        size: 13,
        weight: .regular
    )

    init(savedKey: String) {
        field = Self.field("Stream key", text: savedKey)
        super.init(frame: .zero)
        field.isSecureTextEntry = true
        field.autocorrectionType = .no
        field.autocapitalizationType = .none
        field.spellCheckingType = .no
        field.smartDashesType = .no
        field.smartQuotesType = .no
        field.returnKeyType = .go
        field.enablesReturnKeyAutomatically = true
        field.delegate = self
        remember.isOn = !savedKey.isEmpty

        build(
            title: "YouTube stream key",
            left: [field, message],
            right: [Self.options([Self.option(remember, "Remember on this phone")])],
            main: Self.button("Go live", symbol: "video.fill", red: true) { [weak self] in self?.submit() },
            close: { [weak self] in self?.onCancel?() }
        )
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("Not used in a storyboard")
    }

    func focus() {
        field.becomeFirstResponder()
    }

    func showProblem(_ text: String) {
        message.text = text
    }

    private func submit() {
        let key = (field.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !key.isEmpty else { return }
        onGoLive?(key, remember.isOn)
    }

    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        submit()
        return false
    }
}

/// What to call the live stream and who may see it.
struct YouTubeForm {
    var title = ""
    var unlisted = false
    var forKids = false
    var thumbnail = true
}

/// Going live with a YouTube account: the title, and which account.
final class YouTubePanel: CameraPanel, UITextFieldDelegate {
    enum Answer { case cancel, useKey, chooseAccount, signOut, goLive }

    /// The form comes along every time, so nothing typed gets lost.
    var onAnswer: ((_ answer: Answer, _ form: YouTubeForm) -> Void)?

    private let field: UITextField
    private let unlisted = UISwitch()
    private let forKids = UISwitch()
    private let thumbnail = UISwitch()

    /// - Parameter account: "" when nobody is signed in.
    init(form: YouTubeForm, account: String) {
        field = Self.field("Title on YouTube", text: form.title)
        super.init(frame: .zero)
        field.returnKeyType = .done
        field.delegate = self
        unlisted.isOn = form.unlisted
        forKids.isOn = form.forKids
        thumbnail.isOn = form.thumbnail

        build(
            title: "Go live on YouTube",
            left: [field, accountBox(account)],
            right: [Self.options([
                Self.option(unlisted, "Unlisted", "Only people with the link can find it"),
                Self.option(forKids, "Made for kids"),
                Self.option(thumbnail, "Thumbnail with the team names")
            ])],
            main: Self.button("Go live", symbol: "video.fill", red: true) { [weak self] in self?.send(.goLive) },
            other: Self.button("Use a stream key", symbol: "key.fill") { [weak self] in self?.send(.useKey) },
            close: { [weak self] in self?.send(.cancel) }
        )
    }

    /// The match's name can come in after the form was opened.
    func suggest(title: String) {
        guard !field.isFirstResponder, (field.text ?? "").isEmpty else { return }
        field.text = title
    }

    /// Which account, and one button to change it or sign out.
    private func accountBox(_ account: String) -> UIView {
        let icon = UIImageView(image: UIImage(systemName: "person.crop.circle.fill"))
        icon.tintColor = Self.gold
        icon.contentMode = .scaleAspectFit
        icon.widthAnchor.constraint(equalToConstant: 30).isActive = true
        icon.heightAnchor.constraint(equalToConstant: 30).isActive = true

        let small = Self.label("YouTube account", size: 12, weight: .regular)
        small.textColor = UIColor.white.withAlphaComponent(0.75)
        let name = Self.label(account.isEmpty ? "Not signed in" : account, size: 15, weight: .semibold)
        if !account.isEmpty {
            // An address has no spaces to break at.
            name.numberOfLines = 1
            name.adjustsFontSizeToFitWidth = true
            name.minimumScaleFactor = 0.6
        }
        let texts = UIStackView(arrangedSubviews: [small, name])
        texts.axis = .vertical
        texts.spacing = 1
        for view in [small, name, texts] { Self.giveWay(view) }

        var look = UIButton.Configuration.plain()
        var title = AttributedString(account.isEmpty ? "Choose" : "Change")
        title.font = UIFont.systemFont(ofSize: 15, weight: .bold)
        look.attributedTitle = title
        look.baseForegroundColor = Self.gold
        look.contentInsets = NSDirectionalEdgeInsets(top: 10, leading: 10, bottom: 10, trailing: 4)
        let change = UIButton(configuration: look)
        change.setContentHuggingPriority(.required, for: .horizontal)
        change.setContentCompressionResistancePriority(.required, for: .horizontal)
        if account.isEmpty {
            change.addAction(UIAction { [weak self] _ in self?.send(.chooseAccount) }, for: .touchUpInside)
        } else {
            change.menu = UIMenu(children: [
                UIAction(title: "Use another account", image: UIImage(systemName: "person.2.fill")) { [weak self] _ in
                    self?.send(.chooseAccount)
                },
                UIAction(
                    title: "Sign out",
                    image: UIImage(systemName: "rectangle.portrait.and.arrow.right"),
                    attributes: .destructive
                ) { [weak self] _ in self?.send(.signOut) }
            ])
            change.showsMenuAsPrimaryAction = true
        }

        let box = UIStackView(arrangedSubviews: [icon, texts, change])
        box.spacing = 10
        box.alignment = .center
        box.backgroundColor = Self.box
        box.layer.cornerRadius = 14
        box.isLayoutMarginsRelativeArrangement = true
        box.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 6, leading: 14, bottom: 6, trailing: 10)
        return box
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("Not used in a storyboard")
    }

    private func send(_ answer: Answer) {
        let form = YouTubeForm(
            title: (field.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines),
            unlisted: unlisted.isOn,
            forKids: forKids.isOn,
            thumbnail: thumbnail.isOn
        )
        onAnswer?(answer, form)
    }

    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        textField.resignFirstResponder()
        return false
    }
}
