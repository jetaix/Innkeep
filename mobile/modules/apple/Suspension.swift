// iPhone only: the Mac app runs without it (Safari.swift's Mac module answers in its place).
#if os(iOS)

import Foundation
import UIKit

/// A few seconds of background time each time the app leaves the screen, so
/// that what it was writing is written before iOS suspends it.
///
/// The app shares an App Group with its widget and its Safari extension, and
/// Exact keeps the app's store there. Each write of a kept secret (the session,
/// the Innkeep's address, the push and Live Activity tokens) takes a file lock
/// in that group for as long as the write lasts. iOS ends an app suspended
/// while it holds a lock in a shared container, so that another process cannot
/// wait on it forever (RunningBoard's `0xdead10cc`). Asking for background time
/// when the app leaves lets a write in flight finish and let go of its lock
/// first, as Apple advises for that termination. The locks a launch holds for
/// as long as it runs cannot be let go this way: .ci/exact-patches keeps those
/// out of the group.
enum Suspension {
    /// How long the app asks to stay awake once it has left: a write takes far
    /// less, and iOS grants up to about thirty seconds.
    private static let grace: TimeInterval = 5

    private static var installed = false
    private static var task: UIBackgroundTaskIdentifier = .invalid

    /// Once a process, from the main thread: the module is made as a session starts.
    static func install() {
        let start = {
            guard !installed else { return }
            installed = true
            let center = NotificationCenter.default
            center.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in hold() }
            center.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { _ in release() }
            // Woken in the background (a push, the day's Live Activity): the store may be written then too.
            if UIApplication.shared.applicationState == .background { hold() }
        }
        if Thread.isMainThread { start() } else { DispatchQueue.main.async(execute: start) }
    }

    private static func hold() {
        release()
        task = UIApplication.shared.beginBackgroundTask(withName: "innkeep.store") { release() }
        guard task != .invalid else { return }
        let held = task
        DispatchQueue.main.asyncAfter(deadline: .now() + grace) {
            if task == held { release() }
        }
    }

    private static func release() {
        guard task != .invalid else { return }
        UIApplication.shared.endBackgroundTask(task)
        task = .invalid
    }
}

#endif
