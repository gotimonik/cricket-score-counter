import UIKit

/// A form over the camera picture. Sits above the keyboard and scrolls on
/// small phones, where an ordinary alert would not fit in landscape.
class CameraPanel: UIView {
    fileprivate func build(_ rows: [UIView]) {
        backgroundColor = UIColor.black.withAlphaComponent(0.6)
        let content = UIStackView(arrangedSubviews: rows)
        content.axis = .vertical
        content.spacing = 8
        content.isLayoutMarginsRelativeArrangement = true
        content.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 12, leading: 18, bottom: 12, trailing: 18)
        content.backgroundColor = UIColor(red: 0x0F / 255, green: 0x2E / 255, blue: 0x25 / 255, alpha: 1)
        content.layer.cornerRadius = 16

        let scroll = UIScrollView()
        scroll.contentInsetAdjustmentBehavior = .never
        for box in [scroll, content] { box.translatesAutoresizingMaskIntoConstraints = false }
        addSubview(scroll)
        scroll.addSubview(content)
        let width = content.widthAnchor.constraint(equalToConstant: 560)
        width.priority = .defaultHigh
        NSLayoutConstraint.activate([
            scroll.topAnchor.constraint(equalTo: safeAreaLayoutGuide.topAnchor),
            scroll.leadingAnchor.constraint(equalTo: safeAreaLayoutGuide.leadingAnchor),
            scroll.trailingAnchor.constraint(equalTo: safeAreaLayoutGuide.trailingAnchor),
            scroll.bottomAnchor.constraint(equalTo: keyboardLayoutGuide.topAnchor),
            content.topAnchor.constraint(equalTo: scroll.contentLayoutGuide.topAnchor, constant: 8),
            content.bottomAnchor.constraint(equalTo: scroll.contentLayoutGuide.bottomAnchor, constant: -8),
            content.centerXAnchor.constraint(equalTo: scroll.frameLayoutGuide.centerXAnchor),
            content.widthAnchor.constraint(lessThanOrEqualTo: scroll.frameLayoutGuide.widthAnchor, constant: -16),
            scroll.contentLayoutGuide.widthAnchor.constraint(equalTo: scroll.frameLayoutGuide.widthAnchor),
            width
        ])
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
    fileprivate static func giveWay(_ label: UILabel) {
        label.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        label.setContentHuggingPriority(UILayoutPriority(1), for: .horizontal)
    }

    fileprivate static func row(_ control: UISwitch, _ text: String) -> UIStackView {
        control.accessibilityLabel = text
        let label = label(text, size: 14, weight: .semibold)
        giveWay(label)
        let row = UIStackView(arrangedSubviews: [control, label])
        row.spacing = 10
        row.alignment = .center
        return row
    }

    fileprivate static func button(_ title: String, red: Bool = false, _ action: @escaping () -> Void) -> UIButton {
        let color = red ? UIColor(red: 0xD3 / 255, green: 0x2F / 255, blue: 0x2F / 255, alpha: 1) : UIColor(white: 0.25, alpha: 1)
        let button = UIButton(
            configuration: LiveStreamViewController.pill(title, color: color),
            primaryAction: UIAction { _ in action() }
        )
        button.setContentCompressionResistancePriority(.required, for: .horizontal)
        return button
    }

    fileprivate static func field(_ hint: String, text: String) -> UITextField {
        let field = UITextField()
        field.text = text
        field.borderStyle = .roundedRect
        field.backgroundColor = .white
        field.textColor = .black
        field.attributedPlaceholder = NSAttributedString(string: hint, attributes: [.foregroundColor: UIColor.darkGray])
        field.clearButtonMode = .whileEditing
        field.heightAnchor.constraint(equalToConstant: 40).isActive = true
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

        let row = Self.row(remember, "Remember on this phone")
        row.addArrangedSubview(Self.button("Cancel") { [weak self] in self?.onCancel?() })
        row.addArrangedSubview(Self.button("Go live", red: true) { [weak self] in self?.submit() })
        build([Self.label("YouTube stream key", size: 17, weight: .bold), message, field, row])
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

        let name = Self.label(account.isEmpty ? "Not signed in to YouTube" : account, size: 14, weight: .semibold)
        Self.giveWay(name)
        name.lineBreakMode = .byCharWrapping
        let who = UIStackView(arrangedSubviews: [name, button(account.isEmpty ? "Choose account" : "Change", .chooseAccount)])
        if !account.isEmpty { who.addArrangedSubview(button("Sign out", .signOut)) }
        let answers = UIStackView(arrangedSubviews: [
            button("Cancel", .cancel),
            button("Use a stream key", .useKey),
            UIView(),
            button("Go live", .goLive)
        ])
        for row in [who, answers] {
            row.spacing = 10
            row.alignment = .center
        }
        build([
            Self.label("Go live on YouTube", size: 17, weight: .bold),
            field,
            who,
            Self.row(unlisted, "Unlisted: only people with the link can find it"),
            Self.row(forKids, "This video is made for kids"),
            Self.row(thumbnail, "Make a thumbnail with the team names"),
            answers
        ])
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("Not used in a storyboard")
    }

    private func button(_ title: String, _ answer: Answer) -> UIButton {
        Self.button(title, red: answer == .goLive) { [weak self] in
            guard let self else { return }
            let form = YouTubeForm(
                title: (self.field.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines),
                unlisted: self.unlisted.isOn,
                forKids: self.forKids.isOn,
                thumbnail: self.thumbnail.isOn
            )
            self.onAnswer?(answer, form)
        }
    }

    func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        textField.resignFirstResponder()
        return false
    }
}
