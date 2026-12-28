import com.android.build.api.variant.LibraryAndroidComponentsExtension

buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("com.android.tools.build:gradle:9.5.2")
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.2.10")
    }
}

allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

// Some plugins ask for an older Android SDK than Tauri itself needs.
subprojects {
    plugins.withId("com.android.library") {
        extensions.configure<LibraryAndroidComponentsExtension> {
            finalizeDsl { if ((it.compileSdk ?: 0) < 36) it.compileSdk = 36 }
        }
    }
}

tasks.register("clean").configure {
    delete("build")
}

