// Deep Work Tracker for the Mac: one floating window around the tracker page, a menu bar icon and a global shortcut.
// The page draws everything (tracker/js/mac.js); this owns the window: its size, whether it stays on top, and hiding it.
import AppKit
import Carbon.HIToolbox
import ServiceManagement
import UserNotifications
import WebKit

let trackerURL = URL(string: ProcessInfo.processInfo.environment["TRACKER_URL"] ?? "https://pankajcoding.github.io/tracker/")!

enum Size: String, CaseIterable {
    case slim, list, full
    var title: String { ["slim": "Slim Bar", "list": "To-dos", "full": "Full Tracker"][rawValue]! }
    var first: NSSize { [Size.slim: NSSize(width: 380, height: 44), .list: NSSize(width: 380, height: 520), .full: NSSize(width: 1180, height: 820)][self]! }
    var least: NSSize { [Size.slim: NSSize(width: 320, height: 44), .list: NSSize(width: 320, height: 120), .full: NSSize(width: 480, height: 480)][self]! }
}

// On top it takes the keyboard without bringing the app forward, so the app underneath stays the active one
final class FloatingPanel: NSPanel {
    var lastMouseDown: NSEvent?
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
    override func sendEvent(_ event: NSEvent) {
        if event.type == .leftMouseDown { lastMouseDown = event }
        super.sendEvent(event)
    }
}

final class WebView: WKWebView {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }   // the first click on a button already presses it
}

// The app's own strip for moving and hiding the window. Shown until the page's bar is there (loading, offline, an older page)
final class Strip: NSView {
    static let height: CGFloat = 32
    final class Button: NSButton { override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true } }

    init(width: CGFloat, target: AnyObject, hide: Selector) {
        super.init(frame: NSRect(x: 0, y: 0, width: width, height: Strip.height))
        wantsLayer = true
        layer?.backgroundColor = NSColor(red: 0.10, green: 0.11, blue: 0.14, alpha: 1).cgColor
        appearance = NSAppearance(named: .darkAqua)
        let title = NSTextField(labelWithString: "Deep Work")
        title.font = .systemFont(ofSize: 12, weight: .medium)
        title.textColor = .secondaryLabelColor
        title.frame = NSRect(x: 14, y: 8, width: 200, height: 16)
        let close = Button(image: NSImage(systemSymbolName: "xmark", accessibilityDescription: "Hide")!, target: target, action: hide)
        close.isBordered = false
        close.toolTip = "Hide (Control + Option + T brings it back)"
        close.frame = NSRect(x: width - 34, y: 4, width: 26, height: 24)
        close.autoresizingMask = .minXMargin
        addSubview(title)
        addSubview(close)
    }
    required init?(coder: NSCoder) { nil }
    override func hitTest(_ point: NSPoint) -> NSView? {
        let hit = super.hitTest(point)
        return hit is NSButton || hit == nil ? hit : self   // the title drags too
    }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with event: NSEvent) { window?.performDrag(with: event) }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, NSMenuDelegate, WKScriptMessageHandler, WKUIDelegate, WKNavigationDelegate {
    private let store = UserDefaults.standard
    private var panel: FloatingPanel!
    private var web: WebView!
    private var strip: Strip!
    private var statusItem: NSStatusItem!
    private var hotKey: EventHotKeyRef?
    private var awake: NSObjectProtocol?
    private var size = Size.list
    private var onTop = true   // every launch starts on top
    private var resizing = false
    private var homeTop: CGFloat?   // where the user put the top edge; a tall list near the screen's bottom moves up from it, and back
    private var pendingHeight: CGFloat?

    // MARK: Start

    func applicationDidFinishLaunching(_ note: Notification) {
        // Opens small: Slim if it was left that way, else the to-dos
        size = store.string(forKey: "size") == Size.slim.rawValue ? .slim : .list
        // Without this macOS slows the timer down while the window is hidden
        awake = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "Timer")
        buildMenus()
        buildWindow()
        registerHotKey()
        applyOnTop()
        show()
    }

    private func buildWindow() {
        let config = WKWebViewConfiguration()
        config.userContentController.add(self, name: "tracker")
        config.userContentController.addUserScript(WKUserScript(
            source: "document.documentElement.dataset.mac = '\(size.rawValue)'", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.mediaTypesRequiringUserActionForPlayback = []
        config.preferences.inactiveSchedulingPolicy = .none
        web = WebView(frame: .zero, configuration: config)
        web.uiDelegate = self
        web.navigationDelegate = self
        web.autoresizingMask = [.width, .height]
        let content = NSView(frame: NSRect(origin: .zero, size: size.first))
        content.addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect], owner: self))
        content.wantsLayer = true
        content.layer?.cornerRadius = 12
        content.layer?.masksToBounds = true
        strip = Strip(width: content.bounds.width, target: self, hide: #selector(hide))
        strip.autoresizingMask = [.width, .minYMargin]
        content.addSubview(web)
        content.addSubview(strip)

        makePanel(content, frame: content.frame)
        showStrip(true)

        let wanted = savedSize(size), screen = NSScreen.main?.visibleFrame ?? .zero
        var topRight = NSPoint(x: screen.maxX - 16, y: screen.maxY - 16)
        if let saved = store.string(forKey: "topRight") { topRight = NSPointFromString(saved) }
        place(NSRect(x: topRight.x - wanted.width, y: topRight.y - wanted.height, width: wanted.width, height: wanted.height), animate: false)
        web.load(URLRequest(url: trackerURL))
    }

    // Whether clicking a panel activates the app is fixed when it is made, so pinning and unpinning each make a new one
    private func makePanel(_ content: NSView, frame: NSRect) {
        let style: NSWindow.StyleMask = onTop ? [.borderless, .resizable, .nonactivatingPanel] : [.borderless, .resizable]
        panel = FloatingPanel(contentRect: frame, styleMask: style, backing: .buffered, defer: false)
        panel.title = "Deep Work Tracker"
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = true
        panel.hidesOnDeactivate = false
        panel.isReleasedWhenClosed = false
        panel.contentView = content
        panel.delegate = self
    }

    private func showStrip(_ on: Bool) {
        let b = panel.contentView!.bounds
        strip.isHidden = !on
        strip.frame = NSRect(x: 0, y: b.height - Strip.height, width: b.width, height: Strip.height)
        web.frame = NSRect(x: 0, y: 0, width: b.width, height: b.height - (on ? Strip.height : 0))
    }

    // MARK: Size

    // The list says how tall its to-dos are; only its width is dragged by hand
    private func fitHeight(_ height: CGFloat) {
        guard size == .list else { return }
        if panel.inLiveResize { pendingHeight = height; return }
        let old = panel.frame, tall = max(height, size.least.height), top = homeTop ?? old.maxY
        guard tall != old.height || top != old.maxY else { return }
        homeTop = top
        place(NSRect(x: old.minX, y: top - tall, width: old.width, height: tall), animate: false)
    }

    // The page can't tell the mouse is over it while another app is active, so the window says so
    @objc(mouseEntered:) func mouseEntered(_ event: NSEvent) { web.evaluateJavaScript("window.macHover?.(true)") }
    @objc(mouseExited:) func mouseExited(_ event: NSEvent) { web.evaluateJavaScript("window.macHover?.(false)") }

    // Slim and the list share one width, so collapsing only changes the height
    private func savedSize(_ s: Size) -> NSSize {
        if s == .slim { return NSSize(width: savedSize(.list).width, height: s.first.height) }
        guard let text = store.string(forKey: "size.\(s.rawValue)") else { return s.first }
        let saved = NSSizeFromString(text)
        return NSSize(width: max(saved.width, s.least.width), height: max(saved.height, s.least.height))
    }

    // Grows and shrinks from the top corner nearest the screen's edge, so the bar stays where it was
    private func setSize(_ s: Size) {
        guard s != size else { return }
        size = s
        store.set(s.rawValue, forKey: "size")
        let old = panel.frame, new = savedSize(s), top = homeTop ?? old.maxY
        homeTop = top
        let screen = panel.screen?.visibleFrame ?? old
        let x = old.midX > screen.midX ? old.maxX - new.width : old.minX
        place(NSRect(x: x, y: top - new.height, width: new.width, height: new.height), animate: true)
        tellPage()
    }

    private func place(_ wanted: NSRect, animate: Bool) {
        var f = wanted
        let screen = (NSScreen.screens.first { $0.frame.intersects(f) } ?? NSScreen.main)?.visibleFrame ?? f
        f.size.width = min(f.width, screen.width)
        f.size.height = min(f.height, screen.height)
        f.origin.x = min(max(f.minX, screen.minX), screen.maxX - f.width)
        f.origin.y = min(max(f.minY, screen.minY), screen.maxY - f.height)
        resizing = true
        panel.minSize = NSSize(width: size.least.width, height: size == .list ? f.height : size.least.height)
        panel.maxSize = NSSize(width: 10_000, height: size == .full ? 10_000 : f.height)
        panel.setFrame(f, display: true, animate: animate)
        resizing = false
        saveFrame()
    }

    private func saveFrame() {
        if size == .slim {
            store.set(NSStringFromSize(NSSize(width: panel.frame.width, height: savedSize(.list).height)), forKey: "size.list")
        } else {
            store.set(NSStringFromSize(panel.frame.size), forKey: "size.\(size.rawValue)")
        }
        store.set(NSStringFromPoint(NSPoint(x: panel.frame.maxX, y: panel.frame.maxY)), forKey: "topRight")
    }

    func windowDidMove(_ note: Notification) {
        guard !resizing else { return }
        homeTop = panel.frame.maxY
        saveFrame()
    }
    func windowDidEndLiveResize(_ note: Notification) {
        saveFrame()
        if let h = pendingHeight { pendingHeight = nil; fitHeight(h) }
    }

    // MARK: On top, show, hide

    // On top: over every app, desktop and full-screen app, with no Dock icon.
    // Normal: a window like any other, with a Dock icon and a place in ⌘Tab.
    private func applyOnTop() {
        panel.level = onTop ? .floating : .normal
        panel.collectionBehavior = onTop ? [.canJoinAllSpaces, .fullScreenAuxiliary] : [.managed]
        NSApp.setActivationPolicy(onTop ? .accessory : .regular)
    }

    @objc private func toggleOnTop() {
        onTop.toggle()
        let old = panel!, content = old.contentView!
        old.delegate = nil
        old.contentView = nil
        makePanel(content, frame: old.frame)
        panel.minSize = old.minSize
        panel.maxSize = old.maxSize
        applyOnTop()
        old.orderOut(nil)
        show()
        tellPage()
    }

    private func show() {
        backOnScreen()
        panel.makeKeyAndOrderFront(nil)
        panel.makeFirstResponder(web)
        if !onTop { comeForward() }
    }

    // Dragged past the screen's edge, or left on a display that is gone, the window would open where nobody can see it
    private func backOnScreen() {
        guard !NSScreen.screens.contains(where: { $0.visibleFrame.contains(panel.frame) }) else { return }
        homeTop = nil
        place(panel.frame, animate: false)
    }

    // A normal window must belong to the active app, or clicking the app underneath doesn't cover it.
    // macOS can turn activate() down; opening ourselves again is always honoured.
    private func comeForward() {
        NSApp.activate()
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.25) { [self] in
            guard !onTop, !NSApp.isActive, panel.isVisible else { return }
            NSWorkspace.shared.openApplication(at: Bundle.main.bundleURL, configuration: NSWorkspace.OpenConfiguration())
        }
    }

    // The shortcut: hides the window when you can see it, else brings it to you
    @objc private func toggleShown() {
        if panel.isVisible && (onTop || panel.isKeyWindow) { hide() } else { show() }
    }

    @objc private func hide() { panel.orderOut(nil) }

    func applicationShouldHandleReopen(_ app: NSApplication, hasVisibleWindows: Bool) -> Bool {
        backOnScreen()
        panel.makeKeyAndOrderFront(nil)
        return false
    }

    private func registerHotKey() {   // ⌃⌥T
        var spec = EventTypeSpec(eventClass: OSType(kEventClassKeyboard), eventKind: UInt32(kEventHotKeyPressed))
        InstallEventHandler(GetApplicationEventTarget(), { _, _, me in
            Unmanaged<AppDelegate>.fromOpaque(me!).takeUnretainedValue().toggleShown()
            return noErr
        }, 1, &spec, Unmanaged.passUnretained(self).toOpaque(), nil)
        RegisterEventHotKey(UInt32(kVK_ANSI_T), UInt32(controlKey | optionKey),
                            EventHotKeyID(signature: 0x4457_5431, id: 1), GetApplicationEventTarget(), 0, &hotKey)
    }

    // MARK: Menus

    private func buildMenus() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        statusItem.button?.image = NSImage(systemSymbolName: "timer", accessibilityDescription: "Deep Work Tracker")
        statusItem.menu = NSMenu()
        statusItem.menu?.delegate = self

        // The app's own menu: also what makes ⌘C, ⌘V, ⌘Z and the rest work in the page
        let main = NSMenu()
        func add(_ title: String, _ items: [(String, Selector, String)]) {
            let menu = NSMenu(title: title), holder = NSMenuItem()
            for (name, action, key) in items { menu.addItem(withTitle: name, action: action, keyEquivalent: key) }
            holder.submenu = menu
            main.addItem(holder)
        }
        add("Deep Work", [("Hide", #selector(hide), "w"), ("Reload", #selector(reload), "r"),
                          ("Quit Deep Work", #selector(NSApplication.terminate(_:)), "q")])
        add("Edit", [("Undo", Selector(("undo:")), "z"), ("Redo", Selector(("redo:")), "Z"), ("Cut", #selector(NSText.cut(_:)), "x"),
                     ("Copy", #selector(NSText.copy(_:)), "c"), ("Paste", #selector(NSText.paste(_:)), "v"),
                     ("Select All", #selector(NSText.selectAll(_:)), "a")])
        NSApp.mainMenu = main
    }

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        func add(_ title: String, _ action: Selector, on: Bool = false, key: String = "") -> NSMenuItem {
            let item = menu.addItem(withTitle: title, action: action, keyEquivalent: key)
            item.target = self
            item.state = on ? .on : .off
            return item
        }
        add(panel.isVisible ? "Hide" : "Show", panel.isVisible ? #selector(hide) : #selector(toggleShown), key: "t").keyEquivalentModifierMask = [.control, .option]
        menu.addItem(.separator())
        for s in Size.allCases { add(s.title, #selector(pickSize(_:)), on: s == size).representedObject = s.rawValue }
        menu.addItem(.separator())
        _ = add("Keep on Top", #selector(toggleOnTop), on: onTop)
        _ = add("Open at Login", #selector(toggleLogin), on: SMAppService.mainApp.status == .enabled)
        menu.addItem(.separator())
        _ = add("Reload", #selector(reload))
        menu.addItem(withTitle: "Quit Deep Work", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
    }

    @objc private func pickSize(_ item: NSMenuItem) {
        if let s = (item.representedObject as? String).flatMap(Size.init) { setSize(s) }
        show()
    }

    @objc private func toggleLogin() {
        do {
            if SMAppService.mainApp.status == .enabled { try SMAppService.mainApp.unregister() } else { try SMAppService.mainApp.register() }
        } catch { alert("Couldn’t change Open at Login: \(error.localizedDescription)") }
    }

    @objc private func reload() { web.load(URLRequest(url: trackerURL)) }

    // MARK: The page

    private func tellPage() {
        let over = panel.isVisible && panel.frame.contains(NSEvent.mouseLocation)
        web.evaluateJavaScript("window.macState?.({ size: '\(size.rawValue)', top: \(onTop) }); window.macHover?.(\(over))")
    }

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let ask = message.body as? [String: Any] else { return }
        switch ask["do"] as? String {
        case "ready": showStrip(false); tellPage()
        case "size": if let s = (ask["size"] as? String).flatMap(Size.init) { setSize(s) }
        case "height": if let h = ask["height"] as? Double { fitHeight(h) }
        case "top": toggleOnTop()
        case "hide": hide()
        case "drag": if let e = panel.lastMouseDown, NSEvent.pressedMouseButtons & 1 == 1 { panel.performDrag(with: e) }
        case "notify": notify(ask["title"] as? String ?? "", ask["body"] as? String ?? "")
        default: break
        }
    }

    private func notify(_ title: String, _ body: String) {
        let center = UNUserNotificationCenter.current()
        center.requestAuthorization(options: [.alert]) { ok, _ in
            guard ok else { return }
            let content = UNMutableNotificationContent()
            content.title = title
            content.body = body
            center.add(UNNotificationRequest(identifier: "pomodoro", content: content, trigger: nil))
        }
    }

    // Links to other sites open in the browser
    func webView(_ w: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        if action.targetFrame?.isMainFrame == true, let url = action.request.url, let scheme = url.scheme,
           ["http", "https"].contains(scheme), url.host != trackerURL.host {
            NSWorkspace.shared.open(url)
            return decisionHandler(.cancel)
        }
        decisionHandler(.allow)
    }

    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url, ["http", "https", "mailto"].contains(url.scheme ?? "") { NSWorkspace.shared.open(url) }
        return nil
    }

    func webView(_ w: WKWebView, didCommit n: WKNavigation!) { showStrip(true) }   // the page's bar hides it again with "ready"

    // Offline at launch: say so, and keep trying
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError error: Error) {
        if (error as NSError).code == NSURLErrorCancelled || (error as NSError).domain == "WebKitErrorDomain" { return }
        w.loadHTMLString("<body style='background:#1a1b23;color:#9fa6b6;font:13px -apple-system;padding:12px'>Can’t reach the tracker. Trying again…", baseURL: nil)
        DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in self?.reload() }
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { reload() }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping @MainActor (Bool) -> Void) {
        completionHandler(alert(message, cancel: true))
    }

    @discardableResult private func alert(_ message: String, cancel: Bool = false) -> Bool {
        let a = NSAlert()
        a.messageText = message
        a.addButton(withTitle: "OK")
        if cancel { a.addButton(withTitle: "Cancel") }
        a.window.level = .modalPanel
        NSApp.activate()
        return a.runModal() == .alertFirstButtonReturn
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
