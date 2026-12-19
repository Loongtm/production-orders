import { defineStore } from "pinia";
export const useOrders = defineStore("orders", {
  state: () => ({
    token: sessionStorage.getItem("session") || "",
    data: null,
    error: "",
    loading: false,
    busy: false,
    version: 0,
    q: "",
    status: "",
    sort: "newest",
    page: 1,
  }),
  actions: {
    async request(path, method = "GET", body) {
      const res = await fetch("/api/" + path, {
        method,
        headers: {
          Authorization: "Bearer " + this.token,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        if (res.status === 401 && this.token) this.logout();
        throw Error(json.error || "Request failed");
      }
      return json;
    },
    logout() {
      sessionStorage.removeItem("session");
      this.token = "";
      this.data = null;
      this.version++;
      this.page = 1;
      this.status = this.q = "";
      this.error = "";
      this.loading = false;
    },
    async login(username, password) {
      this.token = (
        await this.request("login", "POST", { username, password })
      ).token;
      sessionStorage.setItem("session", this.token);
      await this.load();
    },
    async load(page = 1) {
      if (!this.token) return;
      const version = ++this.version;
      this.loading = true;
      this.error = "";
      try {
        const params = new URLSearchParams({
          q: this.q,
          status: this.status,
          page,
          sort: this.sort,
        });
        const data = await this.request("orders?" + params);
        if (version === this.version) {
          this.data = data;
          this.page = data.page;
        }
      } catch (e) {
        if (version === this.version || !this.token) this.error = e.message;
      } finally {
        if (version === this.version) this.loading = false;
      }
    },
    async save(order, id) {
      this.busy = true;
      try {
        const result = await this.request(
          id ? "orders/" + id : "orders",
          id ? "PATCH" : "POST",
          order,
        );
        if (!id) {
          this.q = this.status = "";
          this.sort = "newest";
        }
        await this.load(id ? this.page : 1);
        return result;
      } finally {
        this.busy = false;
      }
    },
  },
});
