package app.joshlabs.biblegame

/**
 * 壳的唯一配置处：起始地址与允许在壳内打开的域名。
 * 以后要换成章节入口页，只改 START_URL 这一行，重新打包即可。
 */
object ShellConfig {
    /** 启动后加载的页面（第 13 章试玩样板）。 */
    const val START_URL = "https://game.askbible.me/ch13.html"

    /** 允许在壳内导航的域名（仅 HTTPS）；其余链接交给系统浏览器。 */
    val ALLOWED_HOSTS: Set<String> = setOf(
        "game.askbible.me",
        "genesis-sinai.josh-zeng.workers.dev",
        "genesis-ch33.josh-zeng.workers.dev",
    )
}
