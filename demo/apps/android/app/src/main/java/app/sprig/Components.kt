package app.sprig

import androidx.compose.animation.core.EaseInOut
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.inset
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import app.sprig.bass.Bass
import app.sprig.bass.BassBorder
import app.sprig.bass.BassFg
import app.sprig.bass.BassSurface
import app.sprig.bass.BassSurfaceName
import app.sprig.bass.BassSurfaces

val LocalContent = staticCompositionLocalOf<Content> { error("no content") }

@Composable
fun Glyph(name: String, size: Dp = 20.dp, color: Color = LocalContentColor.current) {
    val data = LocalContent.current.icons.getString(name)
    val path = remember(data) { PathParser().parsePathString(data).toPath() }
    Box(Modifier.size(size).drawBehind {
        scale(this.size.width / 24f, Offset.Zero) {
            drawPath(path, color, style = if (name == "flame") Fill else Stroke(2f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    })
}

@Composable
fun Label(text: String, size: TextUnit = 14.sp, weight: FontWeight = FontWeight.SemiBold, color: Color = Color.Unspecified, modifier: Modifier = Modifier) =
    Text(text, modifier, color = color, fontSize = size, fontWeight = weight, letterSpacing = 0.sp, lineHeight = size * 1.3f)

@Composable
fun Muted(text: String, size: TextUnit = 14.sp) = Label(text, size, FontWeight.Normal, BassFg.muted)

@Composable
fun SurfaceButton(text: String, surface: BassSurfaceName, small: Boolean = false, onClick: () -> Unit = {}) =
    BassSurface(surface, shape = CircleShape, onClick = onClick) {
        Label(text, if (small) 12.sp else 14.sp, modifier = Modifier.padding(horizontal = if (small) 11.dp else 16.dp, vertical = if (small) 7.dp else 9.dp))
    }

@Composable
fun OutlineButton(text: String, onClick: () -> Unit = {}) =
    BassSurface(modifier = Modifier.border(1.dp, BassBorder.strong, CircleShape), shape = CircleShape, onClick = onClick) {
        Label(text, modifier = Modifier.padding(horizontal = 16.dp, vertical = 9.dp))
    }

/** Slides whatever gradient the current surface has. Reads the colours from BASS. */
@Composable
fun Modifier.movingGradient(): Modifier {
    val paint = Bass.current.background
    val shift by rememberInfiniteTransition(label = "glow")
        .animateFloat(0f, 1f, infiniteRepeatable(tween(3000, easing = EaseInOut), RepeatMode.Reverse), label = "shift")
    // inset with negative values makes the drawing area twice as wide, and the brush follows that size.
    return drawBehind { inset(-shift * size.width, 0f, (shift - 1) * size.width, 0f) { drawRect(paint.brush) } }
}

@Composable
fun CelebrateButton(text: String, modifier: Modifier = Modifier, onClick: () -> Unit) =
    BassSurface(BassSurfaces.actionCelebrate, modifier, CircleShape, onClick) {
        Box(Modifier.fillMaxWidth().movingGradient().padding(vertical = 14.dp), Alignment.Center) { Label(text, 16.sp) }
    }

@Composable
fun Pill(text: String, surface: String) = BassSurface(BassSurfaceName(surface), shape = CircleShape) {
    Label(text, 12.sp, modifier = Modifier.padding(horizontal = 9.dp, vertical = 3.dp))
}

@Composable
fun IconTile(icon: String, surface: String) =
    BassSurface(BassSurfaceName(surface), Modifier.size(40.dp), RoundedCornerShape(12.dp), contentAlignment = Alignment.Center) { Glyph(icon) }

@Composable
fun Segments(options: List<Content.Option>, value: String, onChange: (String) -> Unit) =
    BassSurface(BassSurfaces.inset, Modifier.fillMaxWidth(), CircleShape) {
        Row(Modifier.padding(4.dp)) {
            for (option in options) {
                val on = option.id == value
                BassSurface(if (on) BassSurfaces.inverse else null, Modifier.weight(1f).semantics { selected = on }, CircleShape, { onChange(option.id) }, contentAlignment = Alignment.Center) {
                    Label(option.label, color = if (on) BassFg.strong else BassFg.muted, modifier = Modifier.padding(vertical = 8.dp))
                }
            }
        }
    }
