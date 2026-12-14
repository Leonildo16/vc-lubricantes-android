plugins {
    id("com.android.application")
}

android {
    namespace = "com.vclubricantes.app"
    compileSdk = 35
    buildToolsVersion = "35.0.0"

    defaultConfig {
        applicationId = "com.vclubricantes.taller"
        minSdk = 29
        targetSdk = 35
        versionCode = 21
        versionName = "2.1"
    }

    signingConfigs {
        create("githubRelease") {
            val keyPath = System.getenv("VC_KEYSTORE_PATH")
            if (!keyPath.isNullOrBlank()) {
                storeFile = file(keyPath)
                storePassword = System.getenv("VC_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("VC_KEY_ALIAS")
                keyPassword = System.getenv("VC_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".preview"
            versionNameSuffix = "-preview"
            manifestPlaceholders["appLabel"] = "VC Taller Preview"
        }
        release {
            isMinifyEnabled = false
            manifestPlaceholders["appLabel"] = "VC Taller"
            if (!System.getenv("VC_KEYSTORE_PATH").isNullOrBlank()) {
                signingConfig = signingConfigs.getByName("githubRelease")
            }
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
    implementation("androidx.webkit:webkit:1.12.1")
}
