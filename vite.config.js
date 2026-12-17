import { viteStaticCopy } from "vite-plugin-static-copy";
export default {
  base: "./",
  plugins: [
    viteStaticCopy({
      targets: [{ src: "node_modules/cesium/Build/Cesium", dest: "." }],
    }),
  ],
};
