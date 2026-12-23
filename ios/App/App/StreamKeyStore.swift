import Foundation
import Security

/// Remembers the YouTube stream key on this phone. Anyone with the key can
/// stream to the channel, so it's kept in the Keychain, readable only while
/// the phone is unlocked and never copied to another device.
enum StreamKeyStore {
    private static var item: [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "com.cricketscorecounter.mobile.livestream",
            kSecAttrAccount as String: "stream-key"
        ]
    }

    static func save(_ key: String) {
        clear()
        var query = item
        query[kSecValueData as String] = Data(key.utf8)
        query[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        // If this fails the user types the key again next time.
        SecItemAdd(query as CFDictionary, nil)
    }

    /// The saved key, or "".
    static func load() -> String {
        var query = item
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: CFTypeRef?
        guard SecItemCopyMatching(query as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return "" }
        return String(data: data, encoding: .utf8) ?? ""
    }

    static func clear() {
        SecItemDelete(item as CFDictionary)
    }
}
