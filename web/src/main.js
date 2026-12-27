import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import router from "./router";
import { installAnalytics } from "./lib/analytics";
import "./assets/main.css";

const app = createApp(App);
app.use(createPinia());
// before app.use(router), which starts the first navigation
installAnalytics(router);
app.use(router);
app.mount("#app");
