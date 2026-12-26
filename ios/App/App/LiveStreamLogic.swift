import Foundation

// The parts of "Go live" that need no camera or screen. Same rules as the
// Android version (LiveStreamPlugin.java, LiveStreamActivity.java).

/// Only our own overlay page may be drawn on someone's stream.
func liveStreamOverlayURL(_ value: String?) -> URL? {
    guard let value, let url = URL(string: value),
          url.scheme?.lowercased() == "https",
          let host = url.host?.lowercased(),
          host == "cricket-score-counter.com" || host.hasSuffix(".cricket-score-counter.com"),
          url.path.hasPrefix("/overlay/"),
          !url.path.contains("..") else { return nil }
    return url
}

/// Where the video goes: the server address and the stream's name (the key).
struct StreamTarget: Equatable {
    static let youtube = "rtmps://a.rtmps.youtube.com:443/live2"

    let server: String
    let name: String

    /// A YouTube stream key, or the full rtmp(s) address of another service.
    init?(typed: String) {
        let text = typed.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return nil }
        let lower = text.lowercased()
        guard lower.hasPrefix("rtmp://") || lower.hasPrefix("rtmps://") else {
            server = Self.youtube
            name = text
            return
        }
        // scheme://host[:port]/app/name: the name may hold slashes and a query.
        let parts = text.components(separatedBy: "://")
        let path = parts.dropFirst().joined(separator: "://")
            .split(separator: "/", maxSplits: 2, omittingEmptySubsequences: true)
            .map(String.init)
        guard path.count == 3 else { return nil }
        server = "\(parts[0].lowercased())://\(path[0])/\(path[1])"
        name = path[2]
    }
}

/// Lowers the picture quality when the mobile internet can't keep up and
/// brings it back slowly. Fed once a second.
struct BitrateControl {
    enum Change: Equatable {
        case none
        case set(Int)
        /// Nothing left the phone for a while: the connection is dead.
        case lost
    }

    static let secondsBeforeRaise = 10
    static let secondsBeforeLost = 10

    let maximum: Int
    let audio: Int
    private(set) var current: Int
    private var good = 0
    private var silent = 0

    init(maximum: Int, audio: Int) {
        self.maximum = maximum
        self.audio = audio
        current = maximum
    }

    /// - Parameters:
    ///   - sentBytes: bytes sent in the last second.
    ///   - waitingBytes: bytes still waiting on the phone.
    ///   - growing: the waiting line grew several seconds in a row.
    mutating func update(sentBytes: Int, waitingBytes: Int, growing: Bool) -> Change {
        silent = sentBytes == 0 && waitingBytes > 0 ? silent + 1 : 0
        if silent == Self.secondsBeforeLost { return .lost }

        // More than two seconds of video waiting is too much as well.
        if growing || waitingBytes * 8 > current * 2 {
            good = 0
            let measured = sentBytes * 8 - audio
            // Never less than half in one step: one bad second isn't the whole story.
            let next = max(min(current * 8 / 10, measured), current / 2, maximum / 10)
            guard next < current else { return .none }
            current = next
            return .set(next)
        }
        guard current < maximum else { return .none }
        good += 1
        guard good >= Self.secondsBeforeRaise else { return .none }
        good = 0
        current = min(current + maximum / 10, maximum)
        return .set(current)
    }
}

/// What the overlay page tells about the score (window.__cscOverlay, set by
/// StreamOverlay.tsx), as the text in the pill on the camera screen.
struct ScoreStatus: Equatable {
    let text: String
    let good: Bool

    static let connecting = ScoreStatus(text: "Score: connecting…", good: false)

    static func from(json: String?) -> ScoreStatus {
        guard let data = json?.data(using: .utf8),
              let info = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return connecting }
        if (info["valid"] as? Bool) == false {
            return ScoreStatus(text: "Link expired: scan the QR code again", good: false)
        }
        switch info["status"] as? String {
        case "live":
            let score = info["score"] as? String ?? ""
            let overs = info["overs"] as? String ?? ""
            return ScoreStatus(text: "Score live: \(score) (\(overs))", good: true)
        case "scorer_offline":
            return ScoreStatus(text: "Scoring phone is offline", good: false)
        case "ended":
            return ScoreStatus(text: "Match ended", good: false)
        case "not_found":
            return ScoreStatus(text: "Nobody is scoring this match now", good: false)
        default:
            return connecting
        }
    }
}

/// Also from the overlay page: may people go live with their YouTube account
/// yet, and what the match is called.
struct YouTubeOffer: Equatable {
    let offered: Bool
    let title: String

    static func from(json: String?) -> YouTubeOffer? {
        guard let data = json?.data(using: .utf8),
              let info = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return nil }
        return YouTubeOffer(offered: info["youtube"] as? Bool ?? false, title: info["title"] as? String ?? "")
    }
}
