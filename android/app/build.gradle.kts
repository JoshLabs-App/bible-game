import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// 正式签名：钥匙在 ~/.config/android/biblegame-release.properties（不进仓库，见 docs/android/README.md）
// BIBLEGAME_RELEASE_PROPS 可换路径（测试缺配置时用）
val releaseProps = System.getenv("BIBLEGAME_RELEASE_PROPS")?.takeIf { it.isNotBlank() }?.let { File(it) }
    ?: File(System.getProperty("user.home"), ".config/android/biblegame-release.properties")

android {
    namespace = "app.joshlabs.biblegame"
    compileSdk = 36
    defaultConfig {
        applicationId = "app.joshlabs.biblegame"
        minSdk = 26
        targetSdk = 36
        versionCode = 2
        versionName = "1.0.1"
    }
    signingConfigs {
        if (releaseProps.exists()) create("release") {
            val p = Properties()
            FileInputStream(releaseProps).use { p.load(it) }
            storeFile = p.getProperty("storeFile")?.let { file(it) }
            storePassword = p.getProperty("storePassword")
            keyAlias = p.getProperty("keyAlias")
            keyPassword = p.getProperty("keyPassword")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            // 缺签名配置就失败，不退回调试签名（调试签名的包老用户装不上更新）；检查见文件末尾
            signingConfig = signingConfigs.findByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    buildFeatures { buildConfig = true }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
}

// 只在真的要出正式包时校验；调试包、同步等不受影响
gradle.taskGraph.whenReady {
    val wantsRelease = allTasks.any {
        it.project == project && Regex("^(assemble|bundle|package|install)Release.*").matches(it.name)
    }
    if (!wantsRelease) return@whenReady
    val cfg = android.signingConfigs.findByName("release")
        ?: throw GradleException(
            "正式包缺签名配置：找不到 ${releaseProps.path}。不退回调试签名；请确认 ~/.config/android 指向 ~/Desktop/APP/00/android 且有 biblegame-release.properties。"
        )
    val missing = listOf("storeFile" to cfg.storeFile?.path, "storePassword" to cfg.storePassword, "keyAlias" to cfg.keyAlias, "keyPassword" to cfg.keyPassword)
        .filter { it.second.isNullOrBlank() }.map { it.first }
    if (missing.isNotEmpty()) throw GradleException("正式包签名配置不完整，缺：${missing.joinToString("、")}（${releaseProps.path}）")
    if (cfg.storeFile?.exists() != true) throw GradleException("正式包签名文件不存在：${cfg.storeFile}")
}
