plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

android {
    namespace = "app.sprig"
    compileSdk = 37
    defaultConfig {
        applicationId = "app.sprig.demo"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "1.0"
    }
    buildFeatures { compose = true }
    // content.json and icons.json, shared by all three apps
    sourceSets["main"].assets.directories.add("../../../shared")
}

dependencies {
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.compose.material3:material3:1.4.0")
    implementation("androidx.compose.foundation:foundation:1.10.5")
    implementation("androidx.compose.ui:ui:1.10.5")
}
