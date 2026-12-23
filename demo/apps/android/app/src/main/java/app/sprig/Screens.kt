package app.sprig

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.Popup
import app.sprig.bass.BassBorder
import app.sprig.bass.BassFg
import app.sprig.bass.BassFixed
import app.sprig.bass.BassShadowName
import app.sprig.bass.BassShadows
import app.sprig.bass.BassSurface
import app.sprig.bass.BassSurfaceName
import app.sprig.bass.BassSurfaces
import kotlinx.coroutines.delay

/** A surface with a hairline in its own border colour. */
@Composable
private fun Panel(surface: BassSurfaceName, radius: Dp = 24.dp, padding: Dp = 18.dp, gap: Dp = 0.dp, modifier: Modifier = Modifier, shadow: BassShadowName? = null, content: @Composable ColumnScope.() -> Unit) {
    val shape = RoundedCornerShape(radius)
    BassSurface(surface, modifier.fillMaxWidth(), shape, shadow = shadow) {
        Column(Modifier.fillMaxWidth().clip(shape).border(1.dp, BassBorder.subtle, shape).padding(padding), Arrangement.spacedBy(gap), content = content)
    }
}

@Composable
fun TodayScreen(done: Set<String>, setDone: (Set<String>) -> Unit) {
    val content = LocalContent.current
    val toggle = { id: String -> setDone(if (id in done) done - id else done + id) }
    Hero(done, setDone, toggle)
    Panel(BassSurfaces.card, padding = 0.dp, shadow = BassShadows.raised) {
        Label(content.text("habitsTitle"), 17.sp, modifier = Modifier.padding(16.dp, 16.dp, 16.dp, 6.dp))
        content.habits.forEachIndexed { i, habit ->
            if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(BassBorder.subtle))
            BassSurface(modifier = Modifier.semantics { selected = habit.id in done }, onClick = { toggle(habit.id) }) {
                Row(Modifier.padding(horizontal = 16.dp, vertical = 11.dp), Arrangement.spacedBy(12.dp), Alignment.CenterVertically) {
                    IconTile(habit.icon, habit.surface)
                    Column(Modifier.weight(1f)) {
                        Label(habit.title, 16.sp)
                        Muted(habit.meta)
                    }
                    Pill(habit.badge, habit.badgeSurface)
                    if (habit.id in done) BassSurface(BassSurfaces.brand, Modifier.size(28.dp), CircleShape, contentAlignment = Alignment.Center) { Glyph("check", 16.dp) }
                    else Box(Modifier.size(28.dp).border(2.dp, BassBorder.strong, CircleShape))
                }
            }
        }
    }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) { content.messages.forEach { MessageRow(it) } }
}

@Composable
private fun Hero(done: Set<String>, setDone: (Set<String>) -> Unit, toggle: (String) -> Unit) {
    val content = LocalContent.current
    val next = content.habits.firstOrNull { it.id !in done }
    BassSurface(BassSurfaces.inverse, Modifier.fillMaxWidth(), RoundedCornerShape(24.dp)) {
        Column(Modifier.padding(20.dp), Arrangement.spacedBy(16.dp)) {
            Row {
                Column(Modifier.weight(1f)) {
                    Label(content.text("hero.eyebrow"), color = BassFg.brand)
                    Label("${done.size} of ${content.habits.size} done", 28.sp, FontWeight.Bold)
                }
                BassSurface(BassSurfaces.card, shape = CircleShape) {
                    Row(Modifier.padding(horizontal = 10.dp, vertical = 5.dp), Arrangement.spacedBy(4.dp), Alignment.CenterVertically) {
                        Glyph("flame", 15.dp, BassFixed.flame)
                        Label(content.text("hero.streak"), 12.sp)
                    }
                }
            }
            BassSurface(BassSurfaces.inverseInset, Modifier.fillMaxWidth().height(10.dp), CircleShape) {
                BassSurface(BassSurfaces.glow, Modifier.fillMaxWidth(done.size / content.habits.size.toFloat()).fillMaxHeight(), CircleShape) {}
            }
            Muted(content.text("hero.text"))
            BassSurface(BassSurfaces.card, Modifier.fillMaxWidth(), RoundedCornerShape(16.dp)) {
                Column(Modifier.padding(16.dp), Arrangement.spacedBy(12.dp)) {
                    if (next != null) {
                        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                            IconTile(next.icon, next.surface)
                            Column {
                                Muted(content.text("hero.nextLabel"), 12.sp)
                                Label(next.title, 16.sp)
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            SurfaceButton(content.text("hero.done"), BassSurfaces.actionPrimary) { toggle(next.id) }
                            OutlineButton(content.text("hero.skip"))
                        }
                    } else Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Glyph("success", color = BassFg.success)
                        Label(content.text("hero.nextDone"), 16.sp, color = BassFg.success)
                    }
                }
            }
            CelebrateButton(content.text(if (next == null) "hero.undo" else "hero.celebrate")) {
                setDone(content.habits.filter { next != null || it.done }.map { it.id }.toSet())
            }
        }
    }
}

@Composable
private fun MessageRow(message: Content.Message) = Panel(BassSurfaceName("${message.kind}-soft"), 16.dp, 14.dp) {
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
        Glyph(message.kind, 24.dp, when (message.kind) { "error" -> BassFg.error; "warning" -> BassFg.warning; "success" -> BassFg.success; else -> BassFg.info })
        Column(Modifier.weight(1f)) {
            Label(message.title)
            Muted(message.text, 13.sp)
        }
        SurfaceButton(message.action, BassSurfaces.actionPrimary, small = true)
    }
}

@Composable
fun ProgressScreen() {
    val content = LocalContent.current
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        for (stat in content.stats) BassSurface(BassSurfaceName(stat.surface), Modifier.weight(1f), RoundedCornerShape(16.dp)) {
            Column(Modifier.padding(14.dp)) {
                Label(stat.value, 28.sp, FontWeight.Bold)
                Muted(stat.label, 13.sp)
            }
        }
    }
    Panel(BassSurfaces.card, gap = 14.dp, shadow = BassShadows.raised) {
        Label(content.text("weekTitle"), 17.sp)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            for (day in content.week) Column(Modifier.weight(1f).semantics(mergeDescendants = true) { contentDescription = "${(day.value * 100).toInt()} percent" }, Arrangement.spacedBy(6.dp), Alignment.CenterHorizontally) {
                BassSurface(BassSurfaces.inset, Modifier.fillMaxWidth().height(110.dp), RoundedCornerShape(10.dp), contentAlignment = Alignment.BottomCenter) {
                    Bar(day.value == 1f, 10.dp, Modifier.fillMaxWidth().fillMaxHeight(day.value))
                }
                Muted(day.day, 12.sp)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
            for (full in listOf(true, false)) Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                Bar(full, 4.dp, Modifier.size(12.dp))
                Muted(content.text(if (full) "weekFull" else "weekPartial"), 12.sp)
            }
        }
    }
    Column {
        Label(content.text("lab.title"), 17.sp)
        Muted(content.text("lab.text"))
    }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        for (pair in content.strings("lab", "surfaces").chunked(2)) Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            for (name in pair) Panel(BassSurfaceName(name), 16.dp, 12.dp, 10.dp, Modifier.weight(1f)) {
                Column {
                    Label(name)
                    Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                        Muted("muted", 12.sp)
                        Label("brand", 12.sp, FontWeight.Normal, BassFg.brand)
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    SurfaceButton(content.text("lab.primary"), BassSurfaces.actionPrimary, small = true)
                    SurfaceButton(content.text("lab.secondary"), BassSurfaces.actionSecondary, small = true)
                }
            }
        }
    }
}

@Composable
private fun Bar(full: Boolean, radius: Dp, modifier: Modifier) {
    val shape = RoundedCornerShape(radius)
    BassSurface(if (full) BassSurfaces.brand else BassSurfaces.brandSoft, modifier, shape) {
        if (!full) Box(Modifier.matchParentSize().border(1.dp, BassBorder.strong, shape))
    }
}

@Composable
fun NewHabitScreen(startError: Boolean) {
    val content = LocalContent.current
    val t = { key: String -> content.text("form.$key") }
    var name by remember { mutableStateOf("") }
    var note by remember { mutableStateOf(t("noteValue")) }
    var tried by remember { mutableStateOf(startError) }
    val times = content.strings("form", "whenOptions")
    var time by remember { mutableStateOf(times[0]) }
    val allDays = content.strings("form", "dayOptions")
    var days by remember { mutableStateOf(allDays.take(5).toSet()) }
    var reminder by remember { mutableStateOf(true) }
    var toast by remember { mutableStateOf(false) }
    var dialog by remember { mutableStateOf(false) }
    val bad = tried && name.isBlank()
    LaunchedEffect(toast) { if (toast) { delay(2500); toast = false } }

    Panel(BassSurfaces.card, gap = 18.dp, shadow = BassShadows.raised) {
        Label(t("title"), 17.sp)
        Labelled(t("name")) {
            Field(name, { name = it }, t("name"), t("namePlaceholder"), bad)
            if (bad) Row(horizontalArrangement = Arrangement.spacedBy(5.dp), verticalAlignment = Alignment.CenterVertically) {
                Glyph("error", 16.dp, BassFg.error)
                Label(t("nameError"), weight = FontWeight.Normal, color = BassFg.error)
            }
        }
        Labelled(t("note")) { Field(note, { note = it }, t("note"), lines = 2) }
        Labelled(t("when")) { Segments(times.map { Content.Option(it, it) }, time) { time = it } }
        Labelled(t("days")) {
            Row(Modifier.fillMaxWidth(), Arrangement.SpaceBetween) {
                for (day in allDays) {
                    val on = day in days
                    val base = Modifier.size(40.dp).semantics { selected = on }
                    BassSurface(if (on) BassSurfaces.brand else null, if (on) base else base.border(1.dp, BassBorder.strong, CircleShape), CircleShape,
                        { days = if (on) days - day else days + day }, contentAlignment = Alignment.Center) { Label(day) }
                }
            }
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Column(Modifier.weight(1f)) {
                Label(t("reminder"))
                Muted(t("reminderText"), 13.sp)
            }
            BassSurface(if (reminder) BassSurfaces.brand else BassSurfaces.inset,
                Modifier.width(52.dp).semantics { contentDescription = t("reminder"); stateDescription = if (reminder) "On" else "Off" }, CircleShape, { reminder = !reminder }) {
                Box(Modifier.fillMaxWidth().then(if (reminder) Modifier else Modifier.border(1.dp, BassBorder.strong, CircleShape)).padding(4.dp), if (reminder) Alignment.CenterEnd else Alignment.CenterStart) {
                    BassSurface(if (reminder) BassSurfaces.actionPrimary else BassSurfaces.inverse, Modifier.size(24.dp), CircleShape) {}
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CelebrateButton(t("save"), Modifier.weight(1f)) {
                tried = true
                if (name.isNotBlank()) { name = ""; tried = false; toast = true }
            }
            BassSurface(BassSurfaces.inset, shape = CircleShape) {
                Label(t("disabled"), 16.sp, color = BassFg.disabled, modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp))
            }
        }
    }
    Panel(BassSurfaces.errorSoft, gap = 12.dp) {
        Column {
            Label(t("dangerTitle"), 17.sp)
            Muted(t("dangerText"))
        }
        SurfaceButton(t("danger"), BassSurfaces.actionDanger) { dialog = true }
    }

    if (dialog) Dialog({ dialog = false }) {
        Panel(BassSurfaces.card, padding = 24.dp, shadow = BassShadows.floating) {
            Label(t("dialogTitle"), 20.sp, FontWeight.Bold)
            Muted(t("dialogText"), 16.sp)
            Row(Modifier.fillMaxWidth().padding(top = 20.dp), Arrangement.spacedBy(8.dp, Alignment.End)) {
                OutlineButton(t("dialogCancel")) { dialog = false }
                SurfaceButton(t("dialogConfirm"), BassSurfaces.actionDanger) { dialog = false }
            }
        }
    }
    if (toast) Popup(Alignment.BottomCenter) {
        BassSurface(BassSurfaces.inverse, Modifier.padding(bottom = 24.dp), CircleShape, shadow = BassShadows.floating) {
            Row(Modifier.padding(horizontal = 20.dp, vertical = 12.dp), Arrangement.spacedBy(8.dp), Alignment.CenterVertically) {
                Glyph("success", color = BassFg.success)
                Label(t("saved"), 16.sp)
            }
        }
    }
}

@Composable
private fun Labelled(title: String, content: @Composable ColumnScope.() -> Unit) =
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) { Label(title); content() }

@Composable
private fun Field(value: String, onChange: (String) -> Unit, label: String, placeholder: String = "", bad: Boolean = false, lines: Int = 1) {
    val shape = RoundedCornerShape(12.dp)
    BassSurface(BassSurfaces.card, Modifier.fillMaxWidth(), shape) {
        BasicTextField(value, onChange, Modifier.fillMaxWidth().semantics { contentDescription = label }, minLines = lines, singleLine = lines == 1,
            textStyle = TextStyle(color = BassFg.strong, fontSize = 16.sp), cursorBrush = SolidColor(BassFg.brand)) { inner ->
            Box(Modifier.border(1.dp, if (bad) BassBorder.error else BassBorder.strong, shape).padding(horizontal = 14.dp, vertical = 12.dp)) {
                if (value.isEmpty()) Muted(placeholder, 16.sp)
                inner()
            }
        }
    }
}
