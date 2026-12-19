<script setup>
import {
  ArrowRight,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  TriangleAlert,
} from "lucide-vue-next";
defineProps(["data", "busy"]);
defineEmits(["advance", "page", "clear"]);
const format = (day) =>
  new Date(day + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const rank = (n) => (n >= 70 ? "High" : n >= 40 ? "Medium" : "Low");
</script>
<template>
  <table>
    <thead>
      <tr>
        <th>Order ID</th>
        <th>Product name</th>
        <th class="num">Quantity</th>
        <th>Status</th>
        <th>Due date</th>
        <th>Priority</th>
        <th class="num">Action</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="o in data.orders" :key="o.id">
        <td class="mono">PO-{{ o.id }}</td>
        <td class="product">{{ o.productName }}</td>
        <td data-label="Quantity" class="num">
          {{ o.quantity.toLocaleString("en-US") }}
        </td>
        <td data-label="Status">
          <span class="badge" :class="o.status.split(' ')[0]">{{
            o.status
          }}</span>
        </td>
        <td data-label="Due date">
          <span
            v-if="o.dueDate < data.day && o.status !== 'Completed'"
            class="late"
            ><TriangleAlert aria-label="Overdue" />{{ format(o.dueDate) }}</span
          ><template v-else>{{ format(o.dueDate) }}</template>
        </td>
        <td data-label="Priority">
          <span
            v-if="o.priority !== null"
            class="rank"
            :class="rank(o.priority)"
            :title="'Priority score: ' + o.priority + '/100'"
            ><i></i>{{ rank(o.priority) }}</span
          ><span v-else>—</span>
        </td>
        <td class="num">
          <span class="done" v-if="o.status === 'Completed'"
            ><CheckCheck /> Done</span
          >
          <button
            v-else
            :disabled="busy"
            @click="$emit('advance', o)"
            :aria-label="
              (o.status === 'Pending' ? 'Start' : 'Complete') + ' PO-' + o.id
            "
          >
            <template v-if="o.status === 'Pending'"
              >Start <ArrowRight /></template
            ><template v-else>Complete <Check /></template>
          </button>
        </td>
      </tr>
    </tbody>
  </table>
  <div v-if="!data.total" class="empty">
    No matching orders. <button @click="$emit('clear')">Clear filters</button>
  </div>
  <div v-else class="pager row">
    <span
      >{{ (data.page - 1) * data.limit + 1 }}–{{
        (data.page - 1) * data.limit + data.orders.length
      }}
      of {{ data.total }} orders</span
    >
    <div>
      <button
        aria-label="Previous page"
        :disabled="busy || data.page === 1"
        @click="$emit('page', data.page - 1)"
      >
        <ChevronLeft />
      </button>
      {{ data.page }} / {{ data.pages }}
      <button
        aria-label="Next page"
        :disabled="busy || data.page === data.pages"
        @click="$emit('page', data.page + 1)"
      >
        <ChevronRight />
      </button>
    </div>
  </div>
</template>
