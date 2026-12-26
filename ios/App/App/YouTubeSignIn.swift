import AuthenticationServices
import CryptoKit
import Foundation
import Security
import UIKit

extension YouTubeLive {
    /// The app's own iOS client, the one that is used to sign in to the app:
    /// Info.plist has it backwards, as the address Google answers to.
    static let clientID: String = {
        let types = Bundle.main.object(forInfoDictionaryKey: "CFBundleURLTypes") as? [[String: Any]] ?? []
        let schemes = types.flatMap { $0["CFBundleURLSchemes"] as? [String] ?? [] }
        return schemes.first { $0.hasPrefix("com.googleusercontent.apps.") }.map(GoogleSignInRequest.reversed) ?? ""
    }()

    static let shared = YouTubeLive(clientID: clientID, memory: PhoneYouTubeMemory())
}

/// Opens Google's page over the camera screen. The password is typed there,
/// in Safari's own window; this app never sees it.
@MainActor
final class YouTubeSignIn: NSObject, ASWebAuthenticationPresentationContextProviding {
    private let window: UIWindow
    private var page: ASWebAuthenticationSession?
    private var waiting: CheckedContinuation<URL, Error>?

    init(window: UIWindow) {
        self.window = window
    }

    func start() async throws {
        guard !YouTubeLive.clientID.isEmpty else { throw YouTubeError.refused(status: 0, reason: "noClientID") }
        let request = GoogleSignInRequest(clientID: YouTubeLive.clientID, verifier: Self.random(), state: Self.random())
        let digest = SHA256.hash(data: Data(request.verifier.utf8))
        let address = request.page(challenge: Self.base64url(Data(digest)))
        let answer: URL = try await withCheckedThrowingContinuation { waiting in
            self.waiting = waiting
            let page = ASWebAuthenticationSession(url: address, callbackURLScheme: request.scheme) { url, _ in
                Task { @MainActor in self.finish(url) }
            }
            page.presentationContextProvider = self
            self.page = page
            if !page.start() { finish(nil) }
        }
        try await YouTubeLive.shared.finishSignIn(request, code: request.code(from: answer))
    }

    /// No answer: the page was closed. Only the first one counts.
    private func finish(_ answer: URL?) {
        page = nil
        guard let waiting else { return }
        self.waiting = nil
        if let answer {
            waiting.resume(returning: answer)
        } else {
            waiting.resume(throwing: YouTubeError.notAllowed)
        }
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        window
    }

    private static func random() -> String {
        base64url(SymmetricKey(size: .bits256).withUnsafeBytes { Data($0) })
    }

    private static func base64url(_ data: Data) -> String {
        data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-")
            .replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
    }
}

/// The access is kept in the Keychain, on this phone only. The rest is no
/// secret. The Keychain outlives the app, so without the email (gone when the
/// app was deleted) nobody counts as signed in.
struct PhoneYouTubeMemory: YouTubeMemory {
    private static let emailName = "youtubeLiveEmail"
    private static let openName = "youtubeLiveOpen"

    private var item: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "com.cricketscorecounter.mobile.livestream",
            kSecAttrAccount as String: "youtube-access"
        ]
    }

    var email: String { UserDefaults.standard.string(forKey: Self.emailName) ?? "" }

    var openID: String {
        get { UserDefaults.standard.string(forKey: Self.openName) ?? "" }
        nonmutating set { UserDefaults.standard.set(newValue, forKey: Self.openName) }
    }

    func refreshToken() -> String? {
        guard !email.isEmpty else { return nil }
        var query = item
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return String(data: data, encoding: .utf8)
    }

    func save(email: String, refreshToken: String) {
        SecItemDelete(item as CFDictionary)
        var query = item
        query[kSecValueData as String] = Data(refreshToken.utf8)
        // Also while the phone is locked: that's when a stream may be ended.
        query[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        // If this fails, Google's page opens again next time.
        SecItemAdd(query as CFDictionary, nil)
        UserDefaults.standard.set(email.isEmpty ? "YouTube account" : email, forKey: Self.emailName)
    }

    func forgetAccount() {
        SecItemDelete(item as CFDictionary)
        UserDefaults.standard.removeObject(forKey: Self.emailName)
    }
}
