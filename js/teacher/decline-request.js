/* Decline a poke request with a reason */
import { initLayout, toast, withBusy, queryParam, showDemoBanner } from "./ui.js";
import { isDemo, getRequest, respondToRequest } from "./data.js";

initLayout();
showDemoBanner(isDemo);

const $ = (id) => document.getElementById(id);
const form = $("decline-form");
const otherBox = $("other-reason");
const id = queryParam("id");

$("cancel-link").href = id ? `request-details.html?id=${encodeURIComponent(id)}` : "poke-requests.html";

form.addEventListener("change", () => {
  const isOther = form.elements.reason.value === "other";
  otherBox.hidden = !isOther;
  if (isOther) otherBox.focus();
  $("reason-error").textContent = "";
});

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const choice = form.elements.reason.value;
  const reason = choice === "other" ? otherBox.value.trim() : choice;

  if (!choice) return ($("reason-error").textContent = "Please choose a reason.");
  if (!reason) return ($("reason-error").textContent = "Please type your reason.");
  if (!id) return ($("reason-error").textContent = "No request selected.");

  withBusy($("confirm-decline"), async () => {
    await respondToRequest(id, "declined", reason);
    toast("Request declined. The student will see your reason.", "success");
    setTimeout(() => (location.href = "poke-requests.html"), 900);
  });
});

// Leave early if the request was already answered
if (id) {
  getRequest(id).then((request) => {
    if (request && request.status !== "pending") {
      toast(`This request is already ${request.status}.`, "error");
      $("confirm-decline").disabled = true;
    }
  });
}
