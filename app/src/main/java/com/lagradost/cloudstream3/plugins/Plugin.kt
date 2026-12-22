package com.lagradost.cloudstream3.plugins

import android.content.Context
import android.content.res.Resources

/**
 * Minimal Android host lifecycle bridge for extensions built against CloudStream's Plugin API.
 * The cross-platform BasePlugin API remains supplied by the official CloudStream library.
 */
abstract class Plugin : BasePlugin() {
    open fun load(context: Context) {
        load()
    }

    var openSettings: ((Context) -> Unit)? = null
    var resources: Resources? = null
}
