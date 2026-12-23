package app.sprig

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/** Mirrors shared/content.json, which all three apps read. */
class Content(private val json: JSONObject, val icons: JSONObject) {
    class Option(val id: String, val label: String, val icon: String = "")
    class Habit(val id: String, val title: String, val meta: String, val icon: String, val surface: String, val badge: String, val badgeSurface: String, val done: Boolean)
    class Message(val kind: String, val title: String, val text: String, val action: String)
    class Stat(val value: String, val label: String, val surface: String)
    class Day(val day: String, val value: Float)

    /** Text by path, e.g. "hero.skip". */
    fun text(path: String): String = path.split(".").let { keys -> keys.dropLast(1).fold(json) { o, k -> o.getJSONObject(k) }.getString(keys.last()) }
    fun strings(group: String, key: String): List<String> = json.getJSONObject(group).getJSONArray(key).let { a -> List(a.length()) { a.getString(it) } }

    val themes = json.getJSONArray("themes").map { Option(it.getString("id"), it.getString("label")) }
    val tabs = json.getJSONArray("tabs").map { Option(it.getString("id"), it.getString("label"), it.getString("icon")) }
    val habits = json.getJSONArray("habits").map {
        val badge = it.getJSONObject("badge")
        Habit(it.getString("id"), it.getString("title"), it.getString("meta"), it.getString("icon"), it.getString("surface"), badge.getString("text"), badge.getString("surface"), it.getBoolean("done"))
    }
    val messages = json.getJSONArray("messages").map { Message(it.getString("kind"), it.getString("title"), it.getString("text"), it.getString("action")) }
    val stats = json.getJSONArray("stats").map { Stat(it.getString("value"), it.getString("label"), it.getString("surface")) }
    val week = json.getJSONArray("week").map { Day(it.getString("day"), it.getDouble("value").toFloat()) }

    private fun <T> JSONArray.map(f: (JSONObject) -> T) = List(length()) { f(getJSONObject(it)) }

    companion object {
        fun load(context: Context) = Content(read(context, "content.json"), read(context, "icons.json"))
        private fun read(context: Context, file: String) = JSONObject(context.assets.open(file).bufferedReader().use { it.readText() })
    }
}
