package app.sprig

import android.content.Context
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.selection.LocalTextSelectionColors
import androidx.compose.foundation.text.selection.TextSelectionColors
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.sprig.bass.LocalBassMode
import app.sprig.bass.Bass
import app.sprig.bass.BassBorder
import app.sprig.bass.BassFg
import app.sprig.bass.BassSurface
import app.sprig.bass.BassSurfaces

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        val content = Content.load(this)
        val prefs = getSharedPreferences("sprig", Context.MODE_PRIVATE)
        setContent {
            val system = if (isSystemInDarkTheme()) "dark" else "light"
            var stored by rememberSaveable { mutableStateOf(intent.getStringExtra("theme") ?: prefs.getString("theme", null)) }
            val theme = stored?.takeIf { it in Bass.modes } ?: system
            LaunchedEffect(theme) {
                val clear = Color.Transparent.toArgb()
                val bars = if (Bass.isDark(theme)) SystemBarStyle.dark(clear) else SystemBarStyle.light(clear, clear)
                enableEdgeToEdge(bars, bars)
                // Android 12 and later remember this for the next start, also if the system uses another theme.
                if (Build.VERSION.SDK_INT >= 31) splashScreen.setSplashScreenTheme(when (stored) {
                    "light" -> R.style.Launch_Light
                    "dark" -> R.style.Launch_Dark
                    "colorblind" -> R.style.Launch_Colorblind
                    else -> R.style.Launch
                })
            }
            MaterialTheme {
                CompositionLocalProvider(LocalBassMode provides theme, LocalContent provides content) {
                    App(theme, intent.getStringExtra("tab") ?: "today", intent.getBooleanExtra("error", false)) {
                        stored = it
                        prefs.edit().putString("theme", it).apply()
                    }
                }
            }
        }
    }
}

@Composable
private fun App(theme: String, startTab: String, startError: Boolean, setTheme: (String) -> Unit) {
    val content = LocalContent.current
    var tab by rememberSaveable { mutableStateOf(startTab) }
    var done by remember { mutableStateOf(content.habits.filter { it.done }.map { it.id }.toSet()) }
    BassSurface(BassSurfaces.page, Modifier.fillMaxSize()) {
        val selection = TextSelectionColors(BassFg.brand, BassFg.brand.copy(alpha = 0.3f))
        CompositionLocalProvider(LocalTextSelectionColors provides selection) {
            Column(Modifier.safeDrawingPadding()) {
                Header(theme, setTheme, tab) { tab = it }
                Column(Modifier.verticalScroll(rememberScrollState()).padding(16.dp), Arrangement.spacedBy(20.dp)) {
                    when (tab) {
                        "progress" -> ProgressScreen()
                        "new" -> NewHabitScreen(startError)
                        else -> TodayScreen(done) { done = it }
                    }
                }
            }
        }
    }
}

@Composable
private fun Header(theme: String, setTheme: (String) -> Unit, tab: String, setTab: (String) -> Unit) {
    val content = LocalContent.current
    Column(Modifier.padding(start = 16.dp, end = 16.dp, top = 8.dp), Arrangement.spacedBy(14.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Box {
                BassSurface(BassSurfaces.brand, Modifier.size(44.dp), CircleShape, contentAlignment = Alignment.Center) { Label(content.text("initials"), weight = FontWeight.Bold) }
                Box(Modifier.align(Alignment.BottomEnd).offset(4.dp, 4.dp).background(Bass.surfaceBackground, CircleShape).padding(2.dp)) {
                    BassSurface(BassSurfaces.inverse, Modifier.size(16.dp), CircleShape, contentAlignment = Alignment.Center) { Glyph("check", 10.dp) }
                }
            }
            Column {
                Label(content.text("app"), 20.sp, FontWeight.Bold)
                Muted(content.text("date"))
            }
        }
        Segments(content.themes, theme, setTheme)
        Box {
            Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(1.dp).background(BassBorder.subtle))
            Row {
                for (item in content.tabs) {
                    val on = item.id == tab
                    val color = if (on) BassFg.brand else BassFg.muted
                    BassSurface(null, Modifier.weight(1f).semantics { selected = on }, onClick = { setTab(item.id) }, contentAlignment = Alignment.Center) {
                        Row(Modifier.padding(vertical = 10.dp), Arrangement.spacedBy(6.dp), Alignment.CenterVertically) {
                            Glyph(item.icon, 18.dp, color)
                            Label(item.label, color = color)
                        }
                        if (on) Box(Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(2.dp).background(color))
                    }
                }
            }
        }
    }
}
