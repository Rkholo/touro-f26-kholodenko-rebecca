const storageKey = "calendar-hub.v1";
const initialData = {
  events: [
    { id: "dinner", name: "Family Dinner", date: "2026-11-08", time: "18:00" },
    { id: "soccer", name: "Soccer Practice", date: "2026-11-10", time: "16:00" }
  ],
  members: [
    { id: "elena", name: "Elena", availability: "Available Sunday after 5 PM." },
    { id: "jordan", name: "Jordan", availability: "Available Sunday after 6 PM." }
  ]
};
const data = loadCalendar();
const byId = id => document.getElementById(id);
const eventForm = byId("event-form");
const memberSelect = byId("availability-member");
const assigneeSelect = byId("event-assignee");
const searchInput = byId("event-search");
const details = byId("event-details");
let visibleMonth = new Date();
let activeEventId;
let editingId;
let searchQuery = "";

const monthFormat = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const dateFormat = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

function loadCalendar() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved?.events) && Array.isArray(saved?.members)) return saved;
  } catch {
    // The calendar can still be used for this visit if storage is unavailable.
  }
  return initialData;
}

function saveCalendar(status, message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    status.textContent = message;
    return true;
  } catch {
    status.textContent = message + " Changes could not be saved for your next visit.";
    return false;
  }
}

function dateKey(date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function eventDate(event) {
  return new Date(event.date + "T00:00:00");
}

function eventTime(event) {
  const [hours, minutes] = event.time.split(":").map(Number);
  const time = eventDate(event);
  time.setHours(hours, minutes);
  return timeFormat.format(time);
}

function sortedEvents() {
  return [...data.events].sort((a, b) =>
    (a.date + a.time).localeCompare(b.date + b.time)
  );
}

function assigneeName(event) {
  return data.members.find(member => member.id === event.assignee)?.name;
}

function eventButton(event, label, className) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.addEventListener("click", () => showDetails(event));
  return button;
}

function renderMonth(events) {
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const dayCount = new Date(year, month + 1, 0).getDate();
  const today = dateKey(new Date());
  const days = byId("month-days");
  byId("month-heading").textContent = monthFormat.format(visibleMonth);
  days.replaceChildren();

  let row;
  for (let slot = 0; slot < Math.ceil((firstDay + dayCount) / 7) * 7; slot++) {
    if (slot % 7 === 0) row = days.insertRow();
    const cell = row.insertCell();
    const day = slot - firstDay + 1;
    if (day < 1 || day > dayCount) continue;

    const date = dateKey(new Date(year, month, day));
    const time = document.createElement("time");
    time.dateTime = date;
    time.textContent = day;
    if (date === today) time.setAttribute("aria-current", "date");
    cell.append(time);

    events.filter(event => event.date === date).forEach(event => {
      const button = eventButton(event, event.name + " · " + eventTime(event), "calendar-event");
      cell.append(button);
    });
  }
}

function renderUpcoming(events) {
  const list = byId("upcoming-events");
  const today = dateKey(new Date());
  const upcoming = events.filter(event => event.date >= today).slice(0, 5);
  list.replaceChildren();
  if (!upcoming.length) {
    const item = document.createElement("li");
    item.textContent = "No upcoming events. Add one to get started.";
    list.append(item);
  }

  upcoming.forEach(event => {
    const item = document.createElement("li");
    const name = assigneeName(event);
    const summary = dateFormat.format(eventDate(event)) + " · " +
      eventTime(event) + (name ? " · Handling it: " + name : "");
    const button = eventButton(event, event.name, "upcoming-event");
    const title = document.createElement("strong");
    title.textContent = event.name;
    const metadata = document.createElement("span");
    metadata.textContent = summary;
    button.replaceChildren(title, metadata);
    item.append(button);
    list.append(item);
  });
}

function renderSearch(events) {
  const results = byId("search-results");
  results.replaceChildren();
  if (!searchQuery) return;

  const matches = events.filter(event => event.name.toLowerCase().includes(searchQuery));
  byId("search-status").textContent = matches.length
    ? matches.length + (matches.length === 1 ? " event found." : " events found.")
    : "No matching events found.";
  matches.forEach(event => {
    const item = document.createElement("li");
    const label = event.name + " · " + dateFormat.format(eventDate(event)) + " · " + eventTime(event);
    item.append(eventButton(event, label, "calendar-search-result"));
    results.append(item);
  });
}

function renderEvents() {
  const events = sortedEvents();
  renderMonth(events);
  renderUpcoming(events);
  renderSearch(events);
}

function showDetails(event) {
  activeEventId = event.id;
  byId("event-details-title").textContent = event.name;
  byId("event-details-date").textContent = dateFormat.format(eventDate(event)) + " · " + eventTime(event);
  byId("event-details-location").textContent = event.location ? "Location: " + event.location : "";
  const name = assigneeName(event);
  byId("event-details-assignee").textContent = name ? "Handling it: " + name : "";
  details.showModal();
}

function resetEventForm() {
  editingId = undefined;
  eventForm.reset();
  byId("event-date").value = dateKey(new Date());
  byId("event-form-heading").textContent = "Add a Family Event";
  byId("cancel-edit").hidden = true;
}

function renderMembers() {
  const selectedMember = memberSelect.value;
  const selectedAssignee = assigneeSelect.value;
  const availability = byId("member-availability");
  availability.replaceChildren();
  memberSelect.replaceChildren();
  assigneeSelect.replaceChildren(new Option("Unassigned", ""));

  data.members.forEach(member => {
    const text = document.createElement("p");
    text.textContent = member.name + ": " + (member.availability || "Availability not set.");
    availability.append(text);
    memberSelect.add(new Option(member.name, member.id));
    assigneeSelect.add(new Option(member.name, member.id));
  });

  if (selectedMember) memberSelect.value = selectedMember;
  assigneeSelect.value = selectedAssignee;
}

function fillAvailability() {
  const member = data.members.find(person => person.id === memberSelect.value);
  byId("availability-text").value = member?.availability || "";
}

function moveMonth(offset) {
  visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + offset, 1);
  renderMonth(sortedEvents());
}

byId("previous-month").addEventListener("click", () => moveMonth(-1));
byId("next-month").addEventListener("click", () => moveMonth(1));
byId("today").addEventListener("click", () => {
  visibleMonth = new Date();
  renderMonth(sortedEvents());
});

eventForm.addEventListener("submit", submission => {
  submission.preventDefault();
  const nameField = byId("event-name");
  const name = nameField.value.trim();
  const status = byId("event-status");
  if (!name) {
    status.textContent = "Please enter an event name.";
    nameField.focus();
    return;
  }

  const event = {
    id: editingId || crypto.randomUUID(),
    name,
    date: byId("event-date").value,
    time: byId("event-time").value,
    location: byId("event-location").value.trim(),
    assignee: assigneeSelect.value,
    reminder: byId("event-reminder").value
  };
  if (editingId) {
    const index = data.events.findIndex(item => item.id === editingId);
    data.events[index] = event;
  } else {
    data.events.push(event);
  }

  // Switch to the saved event’s month, even if the date is outside the current view.
  visibleMonth = eventDate(event);
  const message = name + (editingId ? " updated." : " added to the calendar.");
  if (saveCalendar(status, message)) {
    // A fresh element replays the animation on each successful save.
    const confirmation = document.createElement("span");
    confirmation.className = "event-save-confirmation";
    confirmation.textContent = message;
    status.replaceChildren(confirmation);
  }
  renderEvents();
  resetEventForm();
});

byId("close-details").addEventListener("click", () => details.close());
byId("edit-event").addEventListener("click", () => {
  const event = data.events.find(item => item.id === activeEventId);
  details.close();
  editingId = event.id;
  byId("event-name").value = event.name;
  byId("event-date").value = event.date;
  byId("event-time").value = event.time;
  byId("event-location").value = event.location || "";
  assigneeSelect.value = event.assignee || "";
  byId("event-reminder").value = event.reminder || "at-event";
  byId("event-status").textContent = "";
  byId("event-form-heading").textContent = "Edit Family Event";
  byId("cancel-edit").hidden = false;
  byId("event-name").focus();
});

byId("cancel-edit").addEventListener("click", () => {
  resetEventForm();
  byId("event-name").focus();
});

byId("delete-event").addEventListener("click", () => {
  const event = data.events.find(item => item.id === activeEventId);
  if (!window.confirm("Delete " + event.name + "?")) return;
  details.close();
  if (editingId === event.id) resetEventForm();
  data.events = data.events.filter(item => item.id !== event.id);
  saveCalendar(byId("event-status"), event.name + " deleted.");
  renderEvents();
  byId("next-month").focus({ preventScroll: true });
});

memberSelect.addEventListener("change", fillAvailability);
byId("availability-form").addEventListener("submit", submission => {
  submission.preventDefault();
  const field = byId("availability-text");
  const status = byId("availability-status");
  const availability = field.value.trim();
  if (!availability) {
    status.textContent = "Please enter availability.";
    field.focus();
    return;
  }
  const member = data.members.find(person => person.id === memberSelect.value);
  member.availability = availability;
  renderMembers();
  saveCalendar(status, member.name + "’s availability updated.");
});

byId("add-member-form").addEventListener("submit", submission => {
  submission.preventDefault();
  const field = byId("member-name");
  const status = byId("member-status");
  const name = field.value.trim();
  if (!name) {
    status.textContent = "Please enter a name.";
    field.focus();
    return;
  }
  if (data.members.some(member => member.name.toLowerCase() === name.toLowerCase())) {
    status.textContent = "That member is already listed.";
    field.focus();
    return;
  }
  const member = { id: crypto.randomUUID(), name, availability: "" };
  data.members.push(member);
  renderMembers();
  memberSelect.value = member.id;
  fillAvailability();
  field.value = "";
  saveCalendar(status, name + " added.");
  byId("availability-status").textContent = "Enter availability for " + name + ".";
  byId("availability-text").focus();
});

byId("search-form").addEventListener("submit", submission => {
  submission.preventDefault();
  searchQuery = searchInput.value.trim().toLowerCase();
  byId("search-status").textContent = searchQuery ? "" : "Enter an event name.";
  renderSearch(sortedEvents());
});

renderMembers();
fillAvailability();
resetEventForm();
renderEvents();
