package com.example.web

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.os.Message
import android.view.View
import android.view.ViewGroup
import android.webkit.CookieManager
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import org.json.JSONObject

class AniListJsBridge(
    private val onThemeChangedCallback: (bgHex: String?, surfaceHex: String?, primaryHex: String?, isDark: Boolean) -> Unit,
    private val onCustomThemeSelectedCallback: (themeId: String) -> Unit,
    private val onSwapForumNotificationChangedCallback: (swapped: Boolean) -> Unit,
    private val onAutoHideNavbarChangedCallback: (enabled: Boolean) -> Unit,
    private val onRouteChangedCallback: (url: String) -> Unit,
    private val onUserStateChangedCallback: (
        username: String,
        avatarUrl: String,
        unreadCount: Int,
        isSignedIn: Boolean,
        isLandingPage: Boolean,
    ) -> Unit,
    private val onTopBarScrollChangedCallback: (visible: Boolean) -> Unit,
    private val onPullGateChangedCallback: (canPull: Boolean) -> Unit,
    private val onBlobDownloadCallback: (fileName: String, mimeType: String, base64: String) -> Unit,
    private val onHapticCallback: (kind: String) -> Unit,
    private val onOpenCloudStreamManagerCallback: () -> Unit,
) {
    @JavascriptInterface
    fun onThemeChanged(bgHex: String?, surfaceHex: String?, primaryHex: String?, isDark: Boolean) {
        onThemeChangedCallback(bgHex, surfaceHex, primaryHex, isDark)
    }

    @JavascriptInterface
    fun onCustomThemeSelected(themeId: String?) {
        onCustomThemeSelectedCallback(themeId ?: CustomThemeId.NONE)
    }

    @JavascriptInterface
    fun onSwapForumNotificationChanged(swapped: Boolean) {
        onSwapForumNotificationChangedCallback(swapped)
    }

    @JavascriptInterface
    fun onAutoHideNavbarChanged(enabled: Boolean) {
        onAutoHideNavbarChangedCallback(enabled)
    }

    @JavascriptInterface
    fun onRouteChanged(url: String?) {
        if (!url.isNullOrBlank()) {
            onRouteChangedCallback(url)
        }
    }

    @JavascriptInterface
    fun onUserStateChanged(
        username: String?,
        avatarUrl: String?,
        unreadCount: Int,
        isSignedIn: Boolean,
        isLandingPage: Boolean,
    ) {
        onUserStateChangedCallback(
            username.orEmpty(),
            avatarUrl.orEmpty(),
            unreadCount.coerceAtLeast(0),
            isSignedIn,
            isLandingPage,
        )
    }

    @JavascriptInterface
    fun onTopBarScrollChanged(visible: Boolean) {
        onTopBarScrollChangedCallback(visible)
    }

    @JavascriptInterface
    fun onPullToRefreshGateChanged(canPull: Boolean) {
        onPullGateChangedCallback(canPull)
    }

    @JavascriptInterface
    fun onBlobDownload(fileName: String?, mimeType: String?, base64Payload: String?) {
        if (base64Payload.isNullOrBlank()) return
        onBlobDownloadCallback(
            fileName ?: "anilist-export",
            mimeType ?: "application/octet-stream",
            base64Payload,
        )
    }

    @JavascriptInterface
    fun haptic(kind: String?) {
        onHapticCallback(kind ?: "tick")
    }

    @JavascriptInterface
    fun openCloudStreamManager() {
        onOpenCloudStreamManagerCallback()
    }
}

data class BlurPillRect(
    val leftDp: Float = 0f,
    val topDp: Float = 0f,
    val widthDp: Float = 0f,
    val heightDp: Float = 0f,
    val visible: Boolean = false,
)

class AniListWebEngine(
    private val context: Context,
    private val onThemeChanged: (bgHex: String?, surfaceHex: String?, primaryHex: String?, isDark: Boolean) -> Unit,
    private val onCustomThemeSelected: (themeId: String) -> Unit,
    private val onSwapForumNotificationChanged: (swapped: Boolean) -> Unit,
    private val onAutoHideNavbarChanged: (enabled: Boolean) -> Unit,
    private val onRouteChanged: (url: String) -> Unit,
    private val onUserStateChanged: (
        username: String,
        avatarUrl: String,
        unreadCount: Int,
        isSignedIn: Boolean,
        isLandingPage: Boolean,
    ) -> Unit,
    private val onTopBarScrollChanged: (visible: Boolean) -> Unit,
    private val onPullGateChanged: (canPull: Boolean) -> Unit,
    private val onBlobDownload: (fileName: String, mimeType: String, base64: String) -> Unit,
    private val onHaptic: (kind: String) -> Unit,
    private val onOpenCloudStreamManager: () -> Unit,
    private val onProgressChanged: (Int) -> Unit,
    private val onPageStarted: (String?) -> Unit,
    private val onPageVisibleOrFinished: (String?) -> Unit,
    private val onMainFrameError: (String?) -> Unit,
    private val onOpenExternalUrl: (String) -> Unit,
    private val onOpenSystemIntent: (String) -> Unit,
    private val onShowFileChooser: (
        filePathCallback: ValueCallback<Array<Uri>>,
        fileChooserParams: WebChromeClient.FileChooserParams,
    ) -> Boolean,
    private val onEnterFullscreen: (
        view: View,
        callback: WebChromeClient.CustomViewCallback,
    ) -> Unit,
    private val onExitFullscreen: () -> Unit,
) {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val assetCache = AniListAssetCache(context)

    @Volatile
    private var lastStatusDp: Int = 28
    @Volatile
    private var lastTopBarDp: Int = 72
    @Volatile
    private var lastBottomBarDp: Int = 92
    @Volatile
    private var lastNavDp: Int = 18
    @Volatile
    private var lastTopBarVisible: Boolean = true
    @Volatile
    private var lastBottomBarVisible: Boolean = true
    @Volatile
    private var lastHasTopSpace: Boolean = true
    @Volatile
    private var lastIsLanding: Boolean = false
    @Volatile
    private var lastCustomThemeId: String = CustomThemeId.NONE
    @Volatile
    private var lastSwapForumNotification: Boolean = false
    @Volatile
    private var lastAutoHideNavbar: Boolean = false
    @Volatile
    private var lastTopPillRect: BlurPillRect = BlurPillRect()
    @Volatile
    private var lastBottomPillRect: BlurPillRect = BlurPillRect()

    private val injectedCss: String by lazy {
        runCatching {
            context.assets.open("inject/anilist_inject.css").bufferedReader().use { it.readText() }
        }.getOrDefault("")
    }

    private val injectedJs: String by lazy {
        runCatching {
            context.assets.open("inject/anilist_inject.js").bufferedReader().use { it.readText() }
        }.getOrDefault("")
    }

    fun warmUp() {
        assetCache.warmUp()
    }

    fun updateNetworkCacheMode(webView: WebView?, isOnline: Boolean) {
        assetCache.isOnline = isOnline
        webView?.settings?.cacheMode = if (isOnline) {
            WebSettings.LOAD_DEFAULT
        } else {
            WebSettings.LOAD_CACHE_ELSE_NETWORK
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    fun createWebView(initialBgArgb: Int): WebView {
        val webView = WebView(context).apply {
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT,
            )
            setBackgroundColor(initialBgArgb)
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            overScrollMode = WebView.OVER_SCROLL_NEVER
        }

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        settings.javaScriptCanOpenWindowsAutomatically = true
        settings.setSupportMultipleWindows(true)
        settings.mediaPlaybackRequiresUserGesture = false
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.setSupportZoom(false)

        val defaultUa = settings.userAgentString.orEmpty()
        settings.userAgentString = defaultUa.replace("; wv)", ")").replace("Version/4.0 ", "")

        val cookieManager = CookieManager.getInstance()
        cookieManager.setAcceptCookie(true)
        cookieManager.setAcceptThirdPartyCookies(webView, true)

        val bridge = AniListJsBridge(
            onThemeChangedCallback = onThemeChanged,
            onCustomThemeSelectedCallback = { themeId ->
                lastCustomThemeId = themeId
                mainHandler.post { onCustomThemeSelected(themeId) }
            },
            onSwapForumNotificationChangedCallback = { swapped ->
                lastSwapForumNotification = swapped
                mainHandler.post { onSwapForumNotificationChanged(swapped) }
            },
            onAutoHideNavbarChangedCallback = { enabled ->
                lastAutoHideNavbar = enabled
                mainHandler.post { onAutoHideNavbarChanged(enabled) }
            },
            onRouteChangedCallback = { url -> mainHandler.post { onRouteChanged(url) } },
            onUserStateChangedCallback = { username, avatar, unread, signedIn, isLanding ->
                mainHandler.post { onUserStateChanged(username, avatar, unread, signedIn, isLanding) }
            },
            onTopBarScrollChangedCallback = { visible ->
                mainHandler.post { onTopBarScrollChanged(visible) }
            },
            onPullGateChangedCallback = onPullGateChanged,
            onBlobDownloadCallback = onBlobDownload,
            onHapticCallback = { kind -> mainHandler.post { onHaptic(kind) } },
            onOpenCloudStreamManagerCallback = { mainHandler.post { onOpenCloudStreamManager() } },
        )
        webView.addJavascriptInterface(bridge, AniListSiteConfig.JS_BRIDGE_NAME)

        webView.setDownloadListener { url, _, _, _, _ ->
            if (!url.isNullOrBlank() && (url.startsWith("http://") || url.startsWith("https://"))) {
                mainHandler.post { onOpenExternalUrl(url) }
            }
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?,
            ): WebResourceResponse? {
                return assetCache.intercept(request) ?: super.shouldInterceptRequest(view, request)
            }

            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?,
            ): Boolean {
                val url = request?.url?.toString() ?: return false
                return handleNavigation(url, request.isForMainFrame)
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                super.onPageStarted(view, url, favicon)
                onPageStarted(url)
                if (view != null && isAniListPage(url)) {
                    injectAssets(view)
                }
            }

            override fun onPageCommitVisible(view: WebView?, url: String?) {
                super.onPageCommitVisible(view, url)
                if (view != null && isAniListPage(url)) {
                    injectAssets(view)
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (view != null && isAniListPage(url)) {
                    injectAssets(view)
                }
                runCatching { CookieManager.getInstance().flush() }
                onPageVisibleOrFinished(url)
            }

            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?,
            ) {
                super.onReceivedError(view, request, error)
                if (request?.isForMainFrame == true) {
                    val code = error?.errorCode ?: 0
                    if (code != ERROR_UNSUPPORTED_SCHEME && code != -3) {
                        onMainFrameError(request.url?.toString())
                    }
                }
            }

            override fun onRenderProcessGone(
                view: WebView?,
                detail: RenderProcessGoneDetail?,
            ): Boolean {
                mainHandler.post { onMainFrameError(view?.url) }
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                super.onProgressChanged(view, newProgress)
                onProgressChanged(newProgress)
            }

            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?,
            ): Boolean {
                if (filePathCallback == null || fileChooserParams == null) return false
                return onShowFileChooser(filePathCallback, fileChooserParams)
            }

            override fun onShowCustomView(view: View?, callback: CustomViewCallback?) {
                if (view == null || callback == null) {
                    super.onShowCustomView(view, callback)
                    return
                }
                onEnterFullscreen(view, callback)
            }

            override fun onHideCustomView() {
                onExitFullscreen()
                super.onHideCustomView()
            }

            override fun onCreateWindow(
                view: WebView?,
                isDialog: Boolean,
                isUserGesture: Boolean,
                resultMsg: Message?,
            ): Boolean {
                val parentWebView = view ?: return false
                val transport = resultMsg?.obj as? WebView.WebViewTransport ?: return false

                val tempWebView = WebView(parentWebView.context)
                tempWebView.webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(
                        popupView: WebView?,
                        request: WebResourceRequest?,
                    ): Boolean {
                        val targetUrl = request?.url?.toString()
                        if (!targetUrl.isNullOrBlank()) {
                            when (val action = LinkPolicy.decide(targetUrl, isMainFrame = true)) {
                                LinkAction.Internal -> parentWebView.loadUrl(targetUrl)
                                is LinkAction.ExternalBrowser -> onOpenExternalUrl(action.url)
                                is LinkAction.SystemIntent -> onOpenSystemIntent(action.url)
                                LinkAction.Ignore -> Unit
                            }
                        }
                        popupView?.let { pv ->
                            mainHandler.post { runCatching { pv.destroy() } }
                        }
                        return true
                    }

                    override fun onPageStarted(popupView: WebView?, url: String?, favicon: Bitmap?) {
                        if (!url.isNullOrBlank() && url != "about:blank") {
                            when (val action = LinkPolicy.decide(url, isMainFrame = true)) {
                                LinkAction.Internal -> parentWebView.loadUrl(url)
                                is LinkAction.ExternalBrowser -> onOpenExternalUrl(action.url)
                                is LinkAction.SystemIntent -> onOpenSystemIntent(action.url)
                                LinkAction.Ignore -> Unit
                            }
                            popupView?.let { pv ->
                                mainHandler.post {
                                    runCatching {
                                        pv.stopLoading()
                                        pv.destroy()
                                    }
                                }
                            }
                        }
                    }
                }
                transport.webView = tempWebView
                resultMsg.sendToTarget()
                return true
            }
        }

        return webView
    }

    private fun handleNavigation(url: String, isMainFrame: Boolean): Boolean {
        return when (val action = LinkPolicy.decide(url, isMainFrame)) {
            LinkAction.Internal -> false
            is LinkAction.ExternalBrowser -> {
                mainHandler.post { onOpenExternalUrl(action.url) }
                true
            }
            is LinkAction.SystemIntent -> {
                mainHandler.post { onOpenSystemIntent(action.url) }
                true
            }
            LinkAction.Ignore -> true
        }
    }

    private fun isAniListPage(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val host = runCatching { Uri.parse(url).host?.lowercase() }.getOrNull() ?: return false
        return LinkPolicy.isAniListHost(host)
    }

    private fun isHomeUrl(url: String?): Boolean {
        if (url.isNullOrBlank()) return false
        val path = runCatching { Uri.parse(url).path?.lowercase().orEmpty() }
            .getOrDefault("")
            .trimEnd('/')
        return path.isEmpty() || path == "/home"
    }

    fun injectAssets(webView: WebView) {
        if (injectedCss.isNotBlank()) {
            val quotedCss = JSONObject.quote(injectedCss)
            val cssScript = """
                (function(){
                  var id='anilist-native-css';
                  var el=document.getElementById(id);
                  if(!el){
                    el=document.createElement('style');
                    el.id=id;
                    (document.head||document.documentElement).appendChild(el);
                  }
                  var css=$quotedCss;
                  if(el.textContent!==css){el.textContent=css;}
                })();
            """.trimIndent()
            webView.evaluateJavascript(cssScript, null)
        }
        if (injectedJs.isNotBlank()) {
            webView.evaluateJavascript(injectedJs, null)
        }
        applyCustomTheme(webView, lastCustomThemeId)
        applySwapForumNotification(webView, lastSwapForumNotification)
        applyAutoHideNavbar(webView, lastAutoHideNavbar)
        val allowTopForCurrentUrl = isHomeUrl(webView.url)
        applyWebInsets(webView, allowTopOverride = allowTopForCurrentUrl)
        applyPillRect(webView, "top", lastTopPillRect, allowTopOverride = allowTopForCurrentUrl)
        applyPillRect(webView, "bottom", lastBottomPillRect)
    }

    fun applyCustomTheme(webView: WebView?, themeId: String) {
        lastCustomThemeId = themeId
        if (webView != null && isAniListPage(webView.url)) {
            val safeId = JSONObject.quote(themeId)
            webView.evaluateJavascript(
                "window.__alActiveCustomTheme=$safeId;if(typeof window.__alApplyCustomTheme==='function'){window.__alApplyCustomTheme($safeId);}",
                null,
            )
        }
    }

    fun applySwapForumNotification(webView: WebView?, swapped: Boolean) {
        lastSwapForumNotification = swapped
        if (webView != null && isAniListPage(webView.url)) {
            webView.evaluateJavascript(
                "window.__alSwapForumNotif=$swapped;if(typeof window.__alApplySwapForumNotification==='function'){window.__alApplySwapForumNotification($swapped);}",
                null,
            )
        }
    }

    fun applyAutoHideNavbar(webView: WebView?, enabled: Boolean) {
        lastAutoHideNavbar = enabled
        if (webView != null && isAniListPage(webView.url)) {
            webView.evaluateJavascript(
                "window.__alAutoHideNavbar=$enabled;if(typeof window.__alApplyAutoHideNavbar==='function'){window.__alApplyAutoHideNavbar($enabled);}",
                null,
            )
        }
    }

    fun updateWebInsets(
        webView: WebView?,
        statusDp: Int,
        navDp: Int,
        topBarDp: Int,
        bottomBarDp: Int,
        topBarVisible: Boolean,
        bottomBarVisible: Boolean,
        hasTopSpace: Boolean,
        isLanding: Boolean,
    ) {
        lastStatusDp = statusDp
        lastNavDp = navDp
        lastTopBarDp = topBarDp
        lastBottomBarDp = bottomBarDp
        lastTopBarVisible = topBarVisible
        lastBottomBarVisible = bottomBarVisible
        lastHasTopSpace = hasTopSpace
        lastIsLanding = isLanding
        if (webView != null && isAniListPage(webView.url)) {
            applyWebInsets(webView)
        }
    }

    fun updateBlurPillRect(webView: WebView?, which: String, rect: BlurPillRect) {
        if (which == "top") {
            lastTopPillRect = rect
        } else {
            lastBottomPillRect = rect
        }
        if (webView != null && isAniListPage(webView.url)) {
            applyPillRect(webView, which, rect)
        }
    }

    private fun applyWebInsets(webView: WebView, allowTopOverride: Boolean = true) {
        val effectiveTopVisible = lastTopBarVisible && allowTopOverride
        val effectiveHasTopSpace = lastHasTopSpace && allowTopOverride
        val script = "if(typeof window.__alUpdateInsets==='function'){window.__alUpdateInsets($lastStatusDp,$lastTopBarDp,$lastBottomBarDp,$effectiveTopVisible,$effectiveHasTopSpace,$lastIsLanding,$lastBottomBarVisible,$lastNavDp);}"
        webView.evaluateJavascript(script, null)
    }

    private fun applyPillRect(webView: WebView, which: String, rect: BlurPillRect, allowTopOverride: Boolean = true) {
        val safeWhich = JSONObject.quote(which)
        val effectiveVisible = if (which == "top") {
            rect.visible && allowTopOverride
        } else {
            rect.visible
        }
        val script = "if(typeof window.__alUpdatePillRect==='function'){window.__alUpdatePillRect($safeWhich,${rect.leftDp},${rect.topDp},${rect.widthDp},${rect.heightDp},$effectiveVisible);}"
        webView.evaluateJavascript(script, null)
    }

    fun navigateToPath(webView: WebView?, path: String) {
        val target = webView ?: return
        val normalized = if (path.startsWith("/")) path else "/$path"
        if (!isAniListPage(target.url)) {
            target.loadUrl("${AniListSiteConfig.BASE_URL}$normalized")
            return
        }
        val safePath = JSONObject.quote(normalized)
        target.evaluateJavascript(
            "(function(){if(typeof window.__alNavigate==='function'){return window.__alNavigate($safePath);}window.location.assign('${AniListSiteConfig.BASE_URL}'+$safePath);return 'FALLBACK';})();",
            null,
        )
    }

    fun scrollToTop(webView: WebView?) {
        webView?.evaluateJavascript(
            "if(typeof window.__alScrollTop==='function'){window.__alScrollTop();}else{window.scrollTo(0,0);}",
            null,
        )
    }

    fun handleSmartBack(webView: WebView?, onExitApp: () -> Unit) {
        if (webView == null) {
            onExitApp()
            return
        }
        val dispatched = runCatching {
            webView.evaluateJavascript(
                "(function(){ return typeof window.__alHandleBack === 'function' ? window.__alHandleBack() : 'NO_OVERLAY'; })();",
            ) { rawResult ->
                val result = rawResult?.trim('"') ?: "NO_OVERLAY"
                if (result == "DISMISSED_OVERLAY") {
                    return@evaluateJavascript
                }
                val wentBack = runCatching {
                    if (webView.canGoBack()) {
                        onTopBarScrollChanged(true)
                        webView.goBack()
                        true
                    } else {
                        false
                    }
                }.getOrDefault(false)
                if (!wentBack) {
                    onExitApp()
                }
            }
        }.isSuccess
        if (!dispatched) {
            onExitApp()
        }
    }

    companion object {
        fun openCustomTab(context: Context, url: String, toolbarArgb: Int) {
            val uri = runCatching { Uri.parse(url) }.getOrNull() ?: return
            val launchedCustomTab = runCatching {
                val colorParams = CustomTabColorSchemeParams.Builder()
                    .setToolbarColor(toolbarArgb)
                    .setNavigationBarColor(toolbarArgb)
                    .build()
                val customTabsIntent = CustomTabsIntent.Builder()
                    .setDefaultColorSchemeParams(colorParams)
                    .setShowTitle(true)
                    .build()
                customTabsIntent.launchUrl(context, uri)
            }.isSuccess

            if (!launchedCustomTab) {
                openSystemIntent(context, url)
            }
        }

        fun openSystemIntent(context: Context, url: String) {
            runCatching {
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
            }
        }
    }
}
