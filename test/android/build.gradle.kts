plugins {
    id("com.android.application") version "9.2.1"
    id("org.jetbrains.kotlin.plugin.compose") version "2.2.10"
}
android {
    namespace = "bass.test"
    compileSdk = 37
    defaultConfig { applicationId = "bass.test"; minSdk = 24; targetSdk = 36 }
    buildFeatures { compose = true }
}
dependencies {
    implementation("androidx.compose.ui:ui:1.10.5")
    implementation("androidx.compose.foundation:foundation:1.10.5")
    implementation("androidx.compose.material3:material3:1.4.0")
    implementation("androidx.activity:activity-compose:1.10.1")
}
