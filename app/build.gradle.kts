plugins {
    id("com.android.application")
}

android {
    namespace = "com.vclubricantes.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.vclubricantes.app"
        minSdk = 29
        targetSdk = 35
        versionCode = 19
        versionName = "1.9"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core:1.15.0")
}
