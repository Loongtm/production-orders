<script setup>
import { ref, onMounted } from "vue";
import {
  Layers,
  Clock3,
  CircleDashed,
  CircleCheck,
  Search,
  Plus,
  LogOut,
  RefreshCw,
  TriangleAlert,
  CalendarDays,
} from "lucide-vue-next";
import OrderTable from "./OrderTable.vue";
import OrderForm from "./OrderForm.vue";
import { useOrders } from "./store";
const s = useOrders(),
  form = ref(),
  demo = ref(false),
  user = ref("manager"),
  password = ref(""),
  toast = ref("");
const cards = [
  ["All", Layers, "All orders"],
  ["Pending", Clock3, "Pending"],
  ["In Progress", CircleDashed, "In progress"],
  ["Completed", CircleCheck, "Completed"],
];
let timer, delay;
function flash(message) {
  toast.value = message;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.value = ""), 3000);
}
function filter(key) {
  s.status = key === "All" || s.status === key ? "" : key;
  s.load();
}
function search() {
  clearTimeout(delay);
  delay = setTimeout(() => s.load(), 220);
}
async function advance(o) {
  try {
    const result = await s.save(
      { status: o.status === "Pending" ? "In Progress" : "Completed" },
      o.id,
    );
    flash("PO-" + result.id + " · " + result.status);
  } catch (e) {
    s.error = e.message;
  }
}
async function login(quick = false) {
  s.busy = true;
  s.error = "";
  try {
    await s.login(
      quick ? "manager" : user.value,
      quick ? "demo" : password.value,
    );
    password.value = "";
  } catch (e) {
    s.error = e.message;
  } finally {
    s.busy = false;
  }
}
onMounted(async () => {
  try {
    demo.value = (await s.request("config")).demo;
    await s.load();
  } catch (e) {
    s.error = e.message;
  }
});
</script>
<template>
  <header>
    <div class="wrap row">
      <div class="brand"><b></b>Foundry <span>Production control</span></div>
      <div v-if="s.token" class="account">
        <strong>PM</strong> Production Manager
        <button
          aria-label="Sign out"
          title="Sign out"
          class="icon"
          @click="s.logout()"
          :disabled="s.busy"
        >
          <LogOut />
        </button>
      </div>
    </div>
  </header>
  <main v-if="!s.token" class="login">
    <form @submit.prevent="login()">
      <div class="eyebrow">MANAGER ACCESS</div>
      <h1>Sign in to Foundry</h1>
      <label
        >Username<input autocomplete="username" v-model="user" required
      /></label>
      <label
        >Password<input
          type="password"
          autocomplete="current-password"
          v-model="password"
          required
      /></label>
      <p v-if="s.error" class="error" role="alert">{{ s.error }}</p>
      <button class="primary" :disabled="s.busy">Sign in</button
      ><button
        v-if="demo"
        type="button"
        @click="login(true)"
        :disabled="s.busy"
      >
        Open local demo
      </button>
    </form>
  </main>
  <main class="wrap" v-else>
    <div class="row title">
      <div>
        <h1>Production orders</h1>
        <span v-if="s.data" class="date"
          ><CalendarDays />{{
            new Date(s.data.day + "T00:00:00Z").toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })
          }}</span
        >
      </div>
      <button class="primary" @click="form.open()" :disabled="s.busy">
        <Plus /> New order
      </button>
    </div>
    <div class="cards" v-if="s.data">
      <button
        v-for="[key, icon, label] in cards"
        :key="key"
        :class="key.split(' ')[0]"
        :aria-pressed="(s.status || 'All') === key"
        @click="filter(key)"
      >
        <span><component :is="icon" />{{ label }}</span
        ><strong>{{ s.data.counts[key] }}</strong>
        <div class="track">
          <div
            :style="{
              width:
                (100 * s.data.counts[key]) / (s.data.counts.All || 1) + '%',
            }"
          ></div>
        </div>
      </button>
    </div>
    <section>
      <div class="tools">
        <div class="search">
          <Search /><input
            v-model="s.q"
            type="search"
            maxlength="100"
            aria-label="Search orders"
            placeholder="Search by ID or product"
            @input="search"
          />
        </div>
        <button
          class="overdue"
          :aria-pressed="s.status === 'Overdue'"
          @click="filter('Overdue')"
        >
          <TriangleAlert /> Overdue ({{ s.data?.counts.Overdue || 0 }})
        </button>
        <select v-model="s.sort" aria-label="Sort orders" @change="s.load()">
          <option value="newest">Newest first</option>
          <option value="due">Due date first</option>
        </select>
        <button
          class="icon"
          aria-label="Refresh"
          title="Refresh"
          @click="s.load(s.page)"
          :disabled="s.busy || s.loading"
        >
          <RefreshCw />
        </button>
      </div>
      <p class="error" v-if="s.error" role="alert">
        {{ s.error }} <button @click="s.load(s.page)">Retry</button>
      </p>
      <OrderTable
        v-else-if="s.data"
        :data="s.data"
        :busy="s.busy || s.loading"
        @page="s.load"
        @advance="advance"
        @clear="
          s.q = '';
          filter('All');
        "
      />
      <p class="empty" v-else>Loading orders…</p>
    </section>
    <OrderForm
      ref="form"
      @created="flash('Order PO-' + $event.id + ' created')"
    />
    <div role="status" class="toast" v-if="toast">{{ toast }}</div>
  </main>
</template>
