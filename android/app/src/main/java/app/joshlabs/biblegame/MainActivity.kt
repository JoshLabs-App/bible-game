package app.joshlabs.biblegame

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Bitmap
import android.net.Uri
import android.net.http.SslError
import android.os.Bundle
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

/**
 * 单 Activity 壳：全屏沉浸的 WebView，加载线上游戏页。
 * 起始地址与允许域名见 [ShellConfig]。
 */
class MainActivity : ComponentActivity() {

    private lateinit var webContainer: FrameLayout
    private lateinit var loadingView: View
    private lateinit var errorView: View
    private var webView: WebView? = null

    /** 是否正显示失败提示页。 */
    private var errorShown = false

    /** 最近一次失败的页面地址，重试时重新加载它。 */
    private var failedUrl: String? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        setContentView(R.layout.activity_main)

        webContainer = findViewById(R.id.web_container)
        loadingView = findViewById(R.id.loading_view)
        errorView = findViewById(R.id.error_view)
        findViewById<View>(R.id.retry_button).setOnClickListener { retry() }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val view = webView
                if (!errorShown && view != null && view.canGoBack()) {
                    view.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        hideSystemBars()
        val view = createWebView()
        // 进程被系统回收后重建：恢复上次的页面与历史；没有可恢复的才加载起始页
        if (savedInstanceState == null || view.restoreState(savedInstanceState) == null) {
            view.loadUrl(ShellConfig.START_URL)
        }
    }

    // ---- WebView ----

    @SuppressLint("SetJavaScriptEnabled", "ClickableViewAccessibility")
    private fun createWebView(): WebView {
        val view = WebView(this)
        view.setBackgroundColor(getColor(R.color.shell_night))
        view.layoutParams = FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT,
        )
        view.overScrollMode = View.OVER_SCROLL_NEVER
        view.isVerticalScrollBarEnabled = false
        view.isHorizontalScrollBarEnabled = false
        // 禁用长按选择与系统上下文菜单、长按震动反馈
        view.isLongClickable = false
        view.isHapticFeedbackEnabled = false
        view.setOnLongClickListener { true }

        view.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true // localStorage：声音开关、地图账本
            mediaPlaybackRequiresUserGesture = false
            // 不允许任何本地文件访问
            allowFileAccess = false
            allowContentAccess = false
            @Suppress("DEPRECATION")
            allowFileAccessFromFileURLs = false
            @Suppress("DEPRECATION")
            allowUniversalAccessFromFileURLs = false
            @Suppress("DEPRECATION")
            saveFormData = false
            mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            // 禁缩放：页面像原生游戏
            setSupportZoom(false)
            builtInZoomControls = false
            displayZoomControls = false
            useWideViewPort = true
            loadWithOverviewMode = false
            // 不随系统字体缩放改页面排版（页面按固定设计稿排）
            textZoom = 100
            setSupportMultipleWindows(false)
            javaScriptCanOpenWindowsAutomatically = false
        }

        view.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                if (message.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                    Log.w(TAG, "console error: ${message.message()} (${message.sourceId()}:${message.lineNumber()})")
                }
                return true
            }
        }
        view.webViewClient = ShellWebViewClient()
        webContainer.addView(view, 0)
        webView = view
        return view
    }

    private inner class ShellWebViewClient : WebViewClient() {

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            val uri = request.url
            if (uri.scheme == "https" && uri.host in ShellConfig.ALLOWED_HOSTS) return false
            openExternally(uri)
            return true
        }

        override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
            // 站内一律只走 HTTPS：明文请求直接拦掉
            if (request.url.scheme == "http") {
                return WebResourceResponse("text/plain", "utf-8", 403, "Blocked", emptyMap(), null)
            }
            return null
        }

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
            Log.i(TAG, "page started: $url")
        }

        override fun onPageFinished(view: WebView, url: String) {
            Log.i(TAG, "page finished: $url")
            if (!errorShown) loadingView.visibility = View.GONE
        }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) showError(request.url.toString(), "error ${error.errorCode} ${error.description}")
        }

        override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, errorResponse: WebResourceResponse) {
            if (request.isForMainFrame && errorResponse.statusCode >= 400) {
                showError(request.url.toString(), "http ${errorResponse.statusCode}")
            }
        }

        override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
            handler.cancel()
            showError(error.url, "ssl ${error.primaryError}")
        }

        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            // 渲染进程被系统杀掉或崩溃：丢掉旧的 WebView，换新的重新加载，壳本身不退出
            Log.w(TAG, "render process gone, crashed=${detail.didCrash()}")
            webContainer.removeView(view)
            view.destroy()
            webView = null
            errorShown = false
            showLoading()
            createWebView().loadUrl(ShellConfig.START_URL)
            return true
        }
    }

    private fun openExternally(uri: Uri) {
        val scheme = uri.scheme ?: return
        if (scheme != "http" && scheme != "https" && scheme != "mailto" && scheme != "tel") return
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE))
        } catch (_: ActivityNotFoundException) {
            Log.w(TAG, "no app to open $uri")
        }
    }

    // ---- 载入中 / 失败提示 ----

    private fun showLoading() {
        errorView.visibility = View.GONE
        loadingView.visibility = View.VISIBLE
    }

    private fun showError(url: String?, reason: String) {
        Log.w(TAG, "load failed: $url ($reason)")
        failedUrl = url
        errorShown = true
        webView?.stopLoading()
        loadingView.visibility = View.GONE
        errorView.visibility = View.VISIBLE
    }

    private fun retry() {
        val target = failedUrl ?: ShellConfig.START_URL
        errorShown = false
        showLoading()
        val view = webView ?: createWebView()
        view.loadUrl(target)
    }

    // ---- 沉浸式全屏 ----

    private fun hideSystemBars() {
        WindowInsetsControllerCompat(window, window.decorView).apply {
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(WindowInsetsCompat.Type.systemBars())
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    // ---- 生命周期 ----

    override fun onResume() {
        super.onResume()
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        webView?.onResume()
        webView?.resumeTimers()
    }

    override fun onPause() {
        webView?.pauseTimers()
        webView?.onPause()
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        super.onPause()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView?.saveState(outState)
    }

    override fun onDestroy() {
        webView?.let {
            webContainer.removeView(it)
            it.destroy()
        }
        webView = null
        super.onDestroy()
    }

    private companion object {
        const val TAG = "BibleGame"
    }
}
