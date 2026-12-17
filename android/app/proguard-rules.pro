# Capacitor & WebGL WebView bridge preservation rules
-keep class com.hauntedmansion.game.** { *; }
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod
