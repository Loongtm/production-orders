<script setup>
import { ref } from "vue";
import { X } from "lucide-vue-next";
import { useOrders } from "./store";
const store = useOrders(),
  dialog = ref(),
  name = ref(""),
  qty = ref(null),
  date = ref(""),
  error = ref("");
const emit = defineEmits(["created"]);
defineExpose({
  open() {
    name.value = date.value = error.value = "";
    qty.value = null;
    dialog.value.showModal();
  },
});
async function submit() {
  try {
    const result = await store.save({
      productName: name.value,
      quantity: qty.value,
      dueDate: date.value,
    });
    dialog.value.close();
    emit("created", result);
  } catch (e) {
    error.value = e.message;
  }
}
</script>
<template>
  <dialog
    ref="dialog"
    aria-labelledby="create-title"
    @cancel="store.busy && $event.preventDefault()"
  >
    <form @submit.prevent="submit">
      <div class="row">
        <h2 id="create-title">New production order</h2>
        <button
          type="button"
          class="icon"
          aria-label="Close"
          :disabled="store.busy"
          @click="dialog.close()"
        >
          <X />
        </button>
      </div>
      <label
        >Product name<input
          v-model.trim="name"
          placeholder="e.g. Motor housing"
          required
          maxlength="100"
          autofocus
      /></label>
      <label
        >Quantity<input
          type="number"
          v-model.number="qty"
          min="1"
          max="1000000"
          required
          placeholder="Units to produce"
      /></label>
      <label
        >Due date<input
          type="date"
          v-model="date"
          required
          min="1000-01-01"
          max="9999-12-31"
      /></label>
      <p class="error" role="alert" v-if="error">{{ error }}</p>
      <footer>
        <button type="button" @click="dialog.close()" :disabled="store.busy">
          Cancel</button
        ><button class="primary" :disabled="store.busy">Create order</button>
      </footer>
    </form>
  </dialog>
</template>
