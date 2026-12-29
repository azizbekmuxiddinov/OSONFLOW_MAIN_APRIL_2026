import { defineConfig } from "vite";
import { resolve } from "path";
import { prototype } from "events";

// Two files, one per run: the launcher every shop loads, and with
// `--mode offers` the part only shops with a website offer need.
export default defineConfig(({ mode }) => ({
    build: {
        // Built straight into the file the widget app serves at /widget.js.
        // A separate dist/ output had to be copied over by hand, and a missed
        // copy left customer sites running a months-old launcher.
        outDir: resolve(__dirname, "../widget/public"),
        // The widget app's public/ holds other assets; never wipe it.
        emptyOutDir: false,
        lib: {
            entry: resolve(
                __dirname,
                mode === "offers" ? "offers.ts" : "embed.ts"
            ),
            name: "EchoWidget",
            fileName: () =>
                mode === "offers" ? "widget-offers.js" : "widget.js",
            formats: ["iife"],
        },
        rollupOptions: {
            output: {
                extend: true,
            },
        },
    },

    server: {
        port: 3002,
        open: "/demo.html"
    }
}));
