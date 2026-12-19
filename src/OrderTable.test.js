// @vitest-environment jsdom
import { test, expect } from "vitest";
import { mount } from "@vue/test-utils";
import OrderTable from "./OrderTable.vue";
const order = {
  id: 12,
  productName: "Frame",
  dueDate: "2026-01-01",
  status: "Pending",
  quantity: 20,
  priority: 80,
};
const data = {
  orders: [order],
  day: "2026-01-02",
  total: 1,
  page: 1,
  pages: 1,
  limit: 8,
};
test("shows order, flags late work and emits start request", async () => {
  const wrapper = mount(OrderTable, { props: { data } });
  expect(wrapper.text()).toContain("Frame");
  expect(wrapper.text()).toContain("High");
  expect(wrapper.find(".late").exists()).toBe(true);
  await wrapper.get('button[aria-label="Start PO-12"]').trigger("click");
  expect(wrapper.emitted("advance")[0][0]).toEqual(order);
});
test("finished work has no action or overdue warning", () => {
  const wrapper = mount(OrderTable, {
    props: {
      data: {
        ...data,
        orders: [{ ...order, status: "Completed", priority: null }],
      },
    },
  });
  expect(wrapper.find("tbody button").exists()).toBe(false);
  expect(wrapper.find(".late").exists()).toBe(false);
});
