import React, { useEffect, useRef, useState } from "react";
import html2canvas from "html2canvas";

const fields = [
  { name: "loadingDate", label: "Load Date", type: "date", className: "date-input" },
  { name: "truckNo", label: "Truck No", placeholder: "e.g. ABC 1234" },
  { name: "company", label: "Company", placeholder: "Company name" },
  { name: "location", label: "Location", placeholder: "Loading location" },
  {
    name: "salary",
    label: "Salary",
    type: "number",
    className: "money-input",
    placeholder: "0.00",
  },
  {
    name: "additionalPay",
    label: "Add Pay",
    type: "number",
    className: "money-input",
    placeholder: "0.00",
  },
];

const taskFieldsByFormat = {
  proton: [
    { name: "loadDate", label: "Load Date", type: "date" },
    { name: "loadPlace", label: "Load Place", maxLength: 500 },
    { name: "loadCapacity", label: "Load Capacity", maxLength: 200 },
    { name: "deliveryDate", label: "Delivery Date", type: "date" },
    { name: "truckNo", label: "Truck No", maxLength: 500 },
    { name: "state", label: "State", maxLength: 500 },
  ],
  tf: [
    { name: "loadDate", label: "Load Date", type: "date" },
    { name: "vendor", label: "Vendor", maxLength: 500 },
    { name: "company", label: "Company", maxLength: 500 },
    { name: "truckNo", label: "Truck No", maxLength: 500 },
    { name: "state", label: "State", maxLength: 500 },
  ],
};

function createEmptyRow(id) {
  return {
    id,
    isSubRow: false,
    parentId: null,
    loadingDate: "",
    truckNo: "",
    company: "",
    location: "",
    salary: "",
    additionalPay: "",
    task: createEmptyTask(),
    remark: "",
  };
}

function createEmptyTask() {
  return {
    format: "proton",
    loadDate: "",
    loadPlace: "",
    loadCapacity: "",
    deliveryDate: "",
    vendor: "",
    company: "",
    truckNo: "",
    state: "",
    routes: "",
    routeItems: [""],
    totalDO: "",
  };
}

function parseTask(value) {
  if (!value) {
    return createEmptyTask();
  }

  let parsedTask;
  try {
    parsedTask = JSON.parse(value);
  } catch {
    return { ...createEmptyTask(), routeItems: [value] };
  }

  if (!parsedTask || typeof parsedTask !== "object" || Array.isArray(parsedTask)) {
    return { ...createEmptyTask(), routeItems: [value] };
  }

  const routeItems = Array.isArray(parsedTask.routeItems)
    ? parsedTask.routeItems.filter((item) => typeof item === "string")
    : [];

  return {
    format: parsedTask.format === "tf" ? "tf" : "proton",
    loadDate: typeof parsedTask.loadDate === "string" ? parsedTask.loadDate : "",
    loadPlace: typeof parsedTask.loadPlace === "string" ? parsedTask.loadPlace : "",
    loadCapacity:
      typeof parsedTask.loadCapacity === "string" ? parsedTask.loadCapacity : "",
    deliveryDate:
      typeof parsedTask.deliveryDate === "string" ? parsedTask.deliveryDate : "",
    vendor: typeof parsedTask.vendor === "string" ? parsedTask.vendor : "",
    company: typeof parsedTask.company === "string" ? parsedTask.company : "",
    truckNo: typeof parsedTask.truckNo === "string" ? parsedTask.truckNo : "",
    state: typeof parsedTask.state === "string" ? parsedTask.state : "",
    routes: typeof parsedTask.routes === "string" ? parsedTask.routes : "",
    routeItems: routeItems.length ? routeItems : [""],
    totalDO: typeof parsedTask.totalDO === "string" ? parsedTask.totalDO : "",
  };
}

function formatLoadDate(value) {
  if (!value) {
    return "";
  }

  const [, , day] = value.split("-").map(Number);
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return `${dayNames[date.getUTCDay()]}, ${day}`;
}

function formatAmount(value) {
  if (value === "" || value === null || value === undefined) {
    return "";
  }

  const amount = Number(value);
  if (!Number.isFinite(amount)) {
    return "";
  }

  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}

function sumAmounts(rows, fieldName) {
  return rows.reduce((total, row) => {
    const amount = Number(row[fieldName]);
    return Number.isFinite(amount) ? total + amount : total;
  }, 0);
}

function getCurrentMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function formatPrintMonth(value) {
  if (!value) {
    return "";
  }

  const [year, month] = value.split("-").map(Number);
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `${monthNames[month - 1]} ${year}`;
}

function App() {
  const initialMonth = getCurrentMonth();
  const [rows, setRows] = useState([]);
  const [editingRows, setEditingRows] = useState(() => new Set());
  const [name, setName] = useState("");
  const [month, setMonth] = useState(initialMonth);
  const [advance, setAdvance] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [taskModalRowId, setTaskModalRowId] = useState(null);
  const [taskDraft, setTaskDraft] = useState(createEmptyTask);
  const [isCapturingTaskScreenshot, setIsCapturingTaskScreenshot] =
    useState(false);
  const [taskScreenshotError, setTaskScreenshotError] = useState("");
  const [taskCopyStatus, setTaskCopyStatus] = useState("");
  const [taskCopyError, setTaskCopyError] = useState(false);
  const nextRowId = useRef(1);
  const changeVersion = useRef(0);
  const monthLoadRequest = useRef(0);
  const taskModalRef = useRef(null);
  const savedSchedule = useRef({
    name: "",
    month: initialMonth,
    advance: "",
    rows: [],
  });
  const totalSalary = sumAmounts(rows, "salary");
  const totalAdditionalPay = sumAmounts(rows, "additionalPay");
  const subtotal = totalSalary + totalAdditionalPay;
  const taskModalIsEditable = editingRows.has(taskModalRowId);

  function createScheduleRows(scheduleRows) {
    let parentId = null;
    return scheduleRows.map((row) => {
      const createdRow = {
        ...createEmptyRow(nextRowId.current++),
        ...row,
        parentId: row.isSubRow ? parentId : null,
        salary: formatAmount(row.salary),
        additionalPay: formatAmount(row.additionalPay),
        task: parseTask(row.task),
      };
      if (!createdRow.isSubRow) {
        parentId = createdRow.id;
      }
      return createdRow;
    });
  }

  function hasUnsavedMonthData() {
    const saved = savedSchedule.current;
    const rowFields = [
      "loadingDate",
      "truckNo",
      "company",
      "location",
      "salary",
      "additionalPay",
      "task",
      "remark",
    ];

    return (
      isDirty &&
      (advance !== saved.advance ||
        rows.length !== saved.rows.length ||
        rows.some((row, index) => {
          const savedRow = saved.rows[index];
          return (
            !savedRow ||
            rowFields.some((field) => row[field] !== savedRow[field])
          );
        }))
    );
  }

  useEffect(() => {
    if (!isSidebarOpen) {
      return undefined;
    }

    function closeSidebarOnEscape(event) {
      if (event.key === "Escape") {
        setIsSidebarOpen(false);
      }
    }

    window.addEventListener("keydown", closeSidebarOnEscape);
    return () => window.removeEventListener("keydown", closeSidebarOnEscape);
  }, [isSidebarOpen]);

  useEffect(() => {
    if (taskModalRowId === null) {
      return undefined;
    }

    function closeTaskModalOnEscape(event) {
      if (event.key === "Escape") {
        setTaskModalRowId(null);
      }
    }

    window.addEventListener("keydown", closeTaskModalOnEscape);
    return () => window.removeEventListener("keydown", closeTaskModalOnEscape);
  }, [taskModalRowId]);

  useEffect(() => {
    let active = true;

    async function loadLatestSchedule() {
      try {
        const response = await fetch("/api/schedules/latest");
        const result = await response.json();
        if (!response.ok) {
          throw new Error(result.error ?? "Could not load the saved schedule.");
        }

        if (active && result) {
          const loadedRows = createScheduleRows(result.rows);
          savedSchedule.current = {
            name: result.name,
            month: result.month,
            advance: formatAmount(result.advance),
            rows: loadedRows,
          };
          setName(result.name);
          setMonth(result.month);
          setAdvance(savedSchedule.current.advance);
          setRows(loadedRows);
        }
      } catch (error) {
        if (active) {
          setSaveMessage(
            `Could not load the saved schedule: ${error.message}`,
          );
          setSaveError(true);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadLatestSchedule();
    return () => {
      active = false;
    };
  }, []);

  function markChanged() {
    changeVersion.current += 1;
    setIsDirty(true);
    setSaveMessage("");
    setSaveError(false);
  }

  async function loadMonthSchedule(nextMonth) {
    if (!nextMonth || nextMonth === month) {
      return;
    }

    if (
      hasUnsavedMonthData() &&
      !window.confirm("Discard unsaved changes for this month?")
    ) {
      return;
    }

    const scheduleName = name.trim();
    if (!scheduleName) {
      const emptySchedule = {
        name,
        month: nextMonth,
        advance: "",
        rows: [],
      };
      savedSchedule.current = emptySchedule;
      setMonth(nextMonth);
      setAdvance("");
      setRows([]);
      setEditingRows(new Set());
      setIsDirty(false);
      setSaveMessage("No schedule saved for this month yet.");
      setSaveError(false);
      return;
    }

    const requestId = ++monthLoadRequest.current;
    setIsLoading(true);
    setSaveMessage(`Loading ${formatPrintMonth(nextMonth)}...`);
    setSaveError(false);

    try {
      const query = new URLSearchParams({
        name: scheduleName,
        month: nextMonth,
      });
      const response = await fetch(`/api/schedules?${query}`);
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Could not load the selected month.");
      }

      if (requestId !== monthLoadRequest.current) {
        return;
      }

      const loadedSchedule = {
        name: result?.name ?? name,
        month: nextMonth,
        advance: formatAmount(result?.advance),
        rows: createScheduleRows(result?.rows ?? []),
      };
      savedSchedule.current = loadedSchedule;
      setName(loadedSchedule.name);
      setMonth(loadedSchedule.month);
      setAdvance(loadedSchedule.advance);
      setRows(loadedSchedule.rows);
      setEditingRows(new Set());
      setIsDirty(!result);
      setSaveMessage(
        result
          ? "Loaded saved schedule."
          : "No schedule saved for this month yet.",
      );
    } catch (error) {
      if (requestId === monthLoadRequest.current) {
        setSaveMessage(`Could not load the selected month: ${error.message}`);
        setSaveError(true);
      }
    } finally {
      if (requestId === monthLoadRequest.current) {
        setIsLoading(false);
      }
    }
  }

  function addRow() {
    const newRow = createEmptyRow(nextRowId.current++);
    setRows((currentRows) => [...currentRows, newRow]);
    setEditingRows((currentRows) => new Set(currentRows).add(newRow.id));
    markChanged();
  }

  function addSubRow(parentId) {
    const newRow = {
      ...createEmptyRow(nextRowId.current++),
      isSubRow: true,
      parentId,
    };
    setRows((currentRows) => {
      const parentIndex = currentRows.findIndex((row) => row.id === parentId);
      if (parentIndex === -1) {
        return currentRows;
      }

      newRow.loadingDate = currentRows[parentIndex].loadingDate;
      let insertIndex = parentIndex + 1;
      while (
        insertIndex < currentRows.length &&
        currentRows[insertIndex].parentId === parentId
      ) {
        insertIndex += 1;
      }
      return [
        ...currentRows.slice(0, insertIndex),
        newRow,
        ...currentRows.slice(insertIndex),
      ];
    });
    setEditingRows((currentRows) => new Set(currentRows).add(newRow.id));
    markChanged();
  }

  function toggleRowEditing(id) {
    setEditingRows((currentRows) => {
      const nextRows = new Set(currentRows);
      if (nextRows.has(id)) {
        nextRows.delete(id);
      } else {
        nextRows.add(id);
      }
      return nextRows;
    });
  }

  function updateRow(id, field, value) {
    setRows((currentRows) => {
      const updatedRows = currentRows.map((row) =>
        row.id === id ? { ...row, [field]: value } : row,
      );
      if (field === "loadingDate") {
        const updatedRow = updatedRows.find((row) => row.id === id);
        if (updatedRow && !updatedRow.isSubRow) {
          return updatedRows.map((row) =>
            row.parentId === id ? { ...row, loadingDate: value } : row,
          );
        }
      }
      return updatedRows;
    });
    markChanged();
  }

  function openTaskModal(row) {
    setTaskDraft({ ...row.task, routeItems: [...row.task.routeItems] });
    setTaskScreenshotError("");
    setTaskCopyStatus("");
    setTaskCopyError(false);
    setTaskModalRowId(row.id);
  }

  async function copyTaskText() {
    const lines = taskFieldsByFormat[taskDraft.format].map(
      (field) => `${field.label}: ${taskDraft[field.name] || "—"}`,
    );
    lines.push(`Routes: ${taskDraft.routes || "—"}`);
    const routes = taskDraft.routeItems.filter((route) => route.trim());
    if (routes.length) {
      lines.push("", ...routes.map((route, index) => `${index + 1}. ${route}`));
    }
    lines.push(`Total DO: ${taskDraft.totalDO || "—"}`);

    setTaskCopyStatus("");
    setTaskCopyError(false);
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setTaskCopyStatus("Task text copied to clipboard.");
    } catch (error) {
      console.error("Task text copy failed:", error);
      setTaskCopyStatus("Unable to copy task text. Please try again.");
      setTaskCopyError(true);
    }
  }

  async function downloadTaskScreenshot() {
    if (!taskModalRef.current) {
      return;
    }

    let downloadUrl;
    let downloadLink;
    setIsCapturingTaskScreenshot(true);
    setTaskScreenshotError("");
    try {
      const canvas = await html2canvas(taskModalRef.current, {
        backgroundColor: "#fff",
        scale: Math.min(window.devicePixelRatio || 1, 2),
      });
      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error("The browser could not encode the screenshot."));
          }
        }, "image/png");
      });
      downloadUrl = URL.createObjectURL(blob);
      downloadLink = document.createElement("a");
      const date = new Date().toISOString().slice(0, 10);
      downloadLink.download = `task-${taskDraft.format}-${date}.png`;
      downloadLink.href = downloadUrl;
      downloadLink.style.display = "none";
      document.body.append(downloadLink);
      downloadLink.click();
    } catch (error) {
      console.error("Task screenshot failed:", error);
      setTaskScreenshotError("Unable to create screenshot. Please try again.");
    } finally {
      downloadLink?.remove();
      if (downloadUrl) {
        window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      }
      setIsCapturingTaskScreenshot(false);
    }
  }

  function updateTaskDraft(field, value) {
    setTaskDraft((currentTask) => ({ ...currentTask, [field]: value }));
  }

  function updateTaskRoute(index, value) {
    setTaskDraft((currentTask) => ({
      ...currentTask,
      routeItems: currentTask.routeItems.map((route, routeIndex) =>
        routeIndex === index ? value : route,
      ),
    }));
  }

  function addTaskRoute() {
    setTaskDraft((currentTask) => ({
      ...currentTask,
      routeItems: [...currentTask.routeItems, ""],
    }));
  }

  function removeTaskRoute(index) {
    setTaskDraft((currentTask) => ({
      ...currentTask,
      routeItems: currentTask.routeItems.filter(
        (_route, routeIndex) => routeIndex !== index,
      ),
    }));
  }

  function saveTaskDraft() {
    const row = rows.find((entry) => entry.id === taskModalRowId);
    if (
      taskModalIsEditable &&
      row &&
      JSON.stringify(row.task) !== JSON.stringify(taskDraft)
    ) {
      updateRow(row.id, "task", {
        ...taskDraft,
        routeItems: taskDraft.routeItems.length ? taskDraft.routeItems : [""],
      });
    }
    setTaskModalRowId(null);
  }

  function moveRow(index, direction) {
    setRows((currentRows) => {
      const row = currentRows[index];
      if (!row || row.isSubRow) {
        return currentRows;
      }

      const groups = currentRows
        .filter((candidate) => !candidate.isSubRow)
        .map((parent) => [
          parent,
          ...currentRows.filter((candidate) => candidate.parentId === parent.id),
        ]);
      const groupIndex = groups.findIndex(([parent]) => parent.id === row.id);
      const targetIndex = groupIndex + direction;
      if (targetIndex < 0 || targetIndex >= groups.length) {
        return currentRows;
      }

      [groups[groupIndex], groups[targetIndex]] = [
        groups[targetIndex],
        groups[groupIndex],
      ];
      return groups.flat();
    });
    markChanged();
  }

  function deleteRow(id) {
    if (!window.confirm("Remove this row from the schedule?")) {
      return;
    }

    setRows((currentRows) =>
      currentRows
        .filter((row) => row.id !== id)
        .map((row) =>
          row.parentId === id ? { ...row, isSubRow: false, parentId: null } : row,
        ),
    );
    setEditingRows((currentRows) => {
      const nextRows = new Set(currentRows);
      nextRows.delete(id);
      return nextRows;
    });
    markChanged();
  }

  function cancelChanges() {
    if (!window.confirm("Discard all unsaved changes?")) {
      return;
    }

    const saved = savedSchedule.current;
    setName(saved.name);
    setMonth(saved.month);
    setAdvance(saved.advance);
    setRows(saved.rows.map((row) => ({ ...row })));
    setEditingRows(new Set());
    changeVersion.current += 1;
    setIsDirty(false);
    setSaveMessage("Unsaved changes were discarded.");
    setSaveError(false);
  }

  async function saveSchedule() {
    if (!name.trim()) {
      setSaveMessage("Enter a name before saving.");
      setSaveError(true);
      return;
    }
    if (!month) {
      setSaveMessage("Choose a month before saving.");
      setSaveError(true);
      return;
    }

    const savedVersion = changeVersion.current;
    const saveSnapshot = {
      name: name.trim(),
      month,
      advance,
      rows: rows.map((row) => ({ ...row })),
    };
    setIsSaving(true);
    setSaveMessage("");
    setSaveError(false);

    try {
      const response = await fetch("/api/schedules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...saveSnapshot,
          rows: saveSnapshot.rows.map(
            ({ id: _id, parentId: _parentId, ...row }) => ({
              ...row,
              task: JSON.stringify(row.task),
            }),
          ),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Could not save the schedule.");
      }

      savedSchedule.current = saveSnapshot;
      if (changeVersion.current === savedVersion) {
        setIsDirty(false);
        setSaveMessage("Saved to the database.");
      } else {
        setSaveMessage("Saved. New changes are still unsaved.");
      }
    } catch (error) {
      setSaveMessage(`Save failed: ${error.message}`);
      setSaveError(true);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main>
      <header className="page-header">
        <div className="nav-start">
          <button
            aria-controls="schedule-sidebar"
            aria-expanded={isSidebarOpen}
            aria-label={isSidebarOpen ? "Close sidebar" : "Open sidebar"}
            className="nav-menu-toggle"
            onClick={() => setIsSidebarOpen((isOpen) => !isOpen)}
            type="button"
          >
            <svg
              aria-hidden="true"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              {isSidebarOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m6 6 12 12M18 6 6 18"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
          <span className="nav-title">Loading Schedule</span>
        </div>
      </header>
      <div className="sidebar-overlay" hidden={!isSidebarOpen}>
        <button
          aria-label="Close sidebar"
          className="sidebar-backdrop"
          onClick={() => setIsSidebarOpen(false)}
          type="button"
        />
        <aside
          aria-labelledby="sidebar-title"
          aria-modal="true"
          className="schedule-sidebar"
          id="schedule-sidebar"
          role="dialog"
        >
          <div className="sidebar-header">
            <h2 id="sidebar-title">Menu</h2>
            <button
              aria-label="Close sidebar"
              className="sidebar-close"
              onClick={() => setIsSidebarOpen(false)}
              type="button"
            >
              <svg
                aria-hidden="true"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m6 6 12 12M18 6 6 18"
                />
              </svg>
            </button>
          </div>
        </aside>
      </div>

      <div className="table-heading">
        <h1>Daily Trip Record</h1>
        <p className="subtitle">
          Manage truck details, locations, and payments.
        </p>
      </div>
      <section className="table-card" aria-label="Loading schedule entries">
        <div className="schedule-details">
          <label className="schedule-field name-field">
            <span>Name:</span>
            <input
              disabled={isLoading}
              onChange={(event) => {
                setName(event.target.value);
                markChanged();
              }}
              placeholder="Enter name"
              required
              type="text"
              value={name}
            />
            <span className="schedule-print-value">{name}</span>
          </label>
          <label className="schedule-field month-field">
            <span>Month:</span>
            <input
              disabled={isLoading || isSaving}
              onChange={(event) => loadMonthSchedule(event.target.value)}
              required
              type="month"
              value={month}
            />
            <span className="schedule-print-value">{formatPrintMonth(month)}</span>
          </label>
          <label className="schedule-field advance-field">
            <span>Advance:</span>
            <input
              disabled={isLoading}
              min="0"
              onChange={(event) => {
                setAdvance(event.target.value);
                markChanged();
              }}
              placeholder="0.00"
              step="0.01"
              type="number"
              value={advance}
            />
            <span className="schedule-print-value">
              RM {formatAmount(advance) || "0"}
            </span>
          </label>
          <div className="schedule-field subtotal-field">
            <span>Subtotal:</span>
            <span className="schedule-print-value">
              RM {formatAmount(subtotal) || "0"}
            </span>
          </div>
        </div>
        <div className="table-toolbar">
          <button
            aria-label="Print schedule"
            className="print-button"
            onClick={() => window.print()}
            title="Print schedule"
            type="button"
          >
            <svg
              aria-hidden="true"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7 8V3h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2m-10-3h10v7H7v-7Z"
              />
            </svg>
          </button>
          <button
            aria-label="Add row"
            className="add-row"
            onClick={addRow}
            title="Add row"
            type="button"
          >
            <svg
              aria-hidden="true"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 5v14m-7-7h14"
              />
            </svg>
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <colgroup>
              <col className="print-col-number" />
              <col className="print-col-date" />
              <col className="print-col-truck" />
              <col className="print-col-company" />
              <col className="print-col-location" />
              <col className="print-col-salary" />
              <col className="print-col-additional-pay" />
              <col className="task-column" />
              <col className="print-col-remark" />
              <col className="action-column" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">No</th>
                {fields.map((field) => (
                  <th key={field.name} scope="col">
                    {field.label}
                  </th>
                ))}
                <th className="screen-only task-column" scope="col">
                  TASK
                </th>
                <th scope="col">Remark</th>
                <th className="screen-only action-column" scope="col">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="empty-state screen-only" colSpan={9}>
                    No schedule entries yet. Select “Add row” to get started.
                  </td>
                  <td className="empty-state print-only" colSpan={8}>
                    No schedule entries yet. Select “Add row” to get started.
                  </td>
                  <td className="screen-only action-column" />
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.id}>
                    <td className="row-number">
                      {row.isSubRow
                        ? ""
                        : rows
                            .slice(0, index + 1)
                            .filter((entry) => !entry.isSubRow).length}
                    </td>
                    {fields.map((field) => {
                      const isReadOnly =
                        !editingRows.has(row.id) ||
                        (row.isSubRow && field.name === "loadingDate");
                      return (
                        <td
                          className={
                            field.name === "loadingDate" ? "date-cell" : undefined
                          }
                          key={field.name}
                        >
                          <input
                            aria-label={field.label}
                            className={`${field.className ?? ""} row-field ${
                              isReadOnly ? "is-readonly" : "is-editing"
                            }`}
                            disabled={
                              isLoading ||
                              (row.isSubRow && field.name === "loadingDate")
                            }
                            min={field.type === "number" ? "0" : undefined}
                            onChange={(event) =>
                              updateRow(row.id, field.name, event.target.value)
                            }
                            placeholder={field.placeholder}
                            readOnly={!editingRows.has(row.id)}
                            step={field.type === "number" ? "0.01" : undefined}
                            tabIndex={isReadOnly ? -1 : 0}
                            type={field.type ?? "text"}
                            value={row[field.name]}
                          />
                          {field.type === "number" && (
                            <span className="print-amount">
                              {formatAmount(row[field.name])}
                            </span>
                          )}
                          {field.name === "loadingDate" && (
                            <span className="print-date">
                              {formatLoadDate(row.loadingDate)}
                            </span>
                          )}
                        </td>
                      );
                    })}
                    <td className="screen-only task-column">
                      <button
                        aria-label={`View task details for row ${index + 1}`}
                        className="task-view-button"
                        disabled={isLoading}
                        onClick={() => openTaskModal(row)}
                        title="View task details"
                        type="button"
                      >
                        <svg
                          aria-hidden="true"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="2"
                        >
                          <circle cx="12" cy="12" r="9" />
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M12 11v5m0-8h.01"
                          />
                        </svg>
                      </button>
                    </td>
                    <td>
                      <textarea
                        aria-label="Remark"
                        className={`row-field remark-field ${
                          editingRows.has(row.id) ? "is-editing" : "is-readonly"
                        }`}
                        disabled={isLoading}
                        onChange={(event) =>
                          updateRow(row.id, "remark", event.target.value)
                        }
                        placeholder="Add a remark"
                        readOnly={!editingRows.has(row.id)}
                        rows="1"
                        tabIndex={editingRows.has(row.id) ? 0 : -1}
                        value={row.remark}
                      />
                      <span className="print-remark">{row.remark}</span>
                    </td>
                    <td className="screen-only action-column">
                      <div className="row-actions">
                        <button
                          aria-label={`Add sub-row for row ${
                            rows
                              .slice(0, index + 1)
                              .filter((entry) => !entry.isSubRow).length
                          }`}
                          className="row-action"
                          disabled={isLoading || row.isSubRow}
                          onClick={() => addSubRow(row.id)}
                          title="Add sub-row for the same day"
                          type="button"
                        >
                          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m-7-7h14" />
                          </svg>
                        </button>
                        <button
                          aria-label={`Move row ${index + 1} up`}
                          className="row-action"
                          disabled={
                            isLoading ||
                            row.isSubRow ||
                            rows
                              .slice(0, index)
                              .every((entry) => entry.isSubRow)
                          }
                          onClick={() => moveRow(index, -1)}
                          title="Move up"
                          type="button"
                        >
                          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 15l6-6 6 6" />
                          </svg>
                        </button>
                        <button
                          aria-label={`Move row ${index + 1} down`}
                          className="row-action"
                          disabled={
                            isLoading ||
                            row.isSubRow ||
                            rows
                              .slice(index + 1)
                              .every((entry) => entry.isSubRow)
                          }
                          onClick={() => moveRow(index, 1)}
                          title="Move down"
                          type="button"
                        >
                          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
                          </svg>
                        </button>
                        <button
                          aria-label={`${
                            editingRows.has(row.id) ? "Finish editing" : "Edit"
                          } row ${index + 1}`}
                          className={`row-action edit-row${
                            editingRows.has(row.id) ? " is-editing" : ""
                          }`}
                          disabled={isLoading}
                          onClick={() => toggleRowEditing(row.id)}
                          title={
                            editingRows.has(row.id) ? "Finish editing" : "Edit row"
                          }
                          type="button"
                        >
                          <svg
                            aria-hidden="true"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            {editingRows.has(row.id) ? (
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m5 12 4 4L19 6"
                              />
                            ) : (
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="m16 4 4 4M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z"
                              />
                            )}
                          </svg>
                        </button>
                      <button
                        aria-label={`Delete row ${index + 1}`}
                        className="delete-row"
                        disabled={isLoading}
                        onClick={() => deleteRow(row.id)}
                        title="Delete row"
                        type="button"
                      >
                        <svg
                          aria-hidden="true"
                          fill="none"
                          viewBox="0 0 24 24"
                          stroke="currentColor"
                          strokeWidth="1.8"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            d="M4 7h16m-10 4v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"
                          />
                        </svg>
                      </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="schedule-totals">
              <tr>
                <th className="totals-label" colSpan={5} scope="row">
                  Total
                </th>
                <td>{formatAmount(totalSalary) || "0"}</td>
                <td>{formatAmount(totalAdditionalPay) || "0"}</td>
                <td className="screen-only task-column" />
                <td />
                <td className="action-column" />
              </tr>
            </tfoot>
          </table>
        </div>
        <footer className="table-footer">
          <span aria-live="polite">
            {rows.length} {rows.length === 1 ? "entry" : "entries"}
          </span>
          <span
            className={saveError ? "save-status is-error" : "save-status"}
            role="status"
          >
            {isLoading
              ? "Loading the latest saved schedule..."
              : saveMessage || "Enter details directly in the table."}
          </span>
        </footer>
      </section>
      {taskModalRowId !== null && (
        <div
          className="task-modal-overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setTaskModalRowId(null);
            }
          }}
        >
          <section
            aria-labelledby="task-modal-title"
            aria-modal="true"
            className="task-modal"
            ref={taskModalRef}
            role="dialog"
          >
            <div className="task-modal-heading">
              <h2 id="task-modal-title">
                {taskDraft.format === "tf" ? "Task TF" : "Task Proton"}
              </h2>
              {!taskModalIsEditable && (
                <div className="task-modal-heading-actions">
                  <button
                    aria-label="Copy task text"
                    className="task-copy-button"
                    data-html2canvas-ignore="true"
                    onClick={copyTaskText}
                    title="Copy task text"
                    type="button"
                  >
                    <svg
                      aria-hidden="true"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <rect height="13" rx="2" width="11" x="8" y="8" />
                      <path
                        d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <button
                    aria-label="Download task screenshot"
                    className="task-screenshot-button"
                    data-html2canvas-ignore="true"
                    disabled={isCapturingTaskScreenshot}
                    onClick={downloadTaskScreenshot}
                    title="Download task screenshot"
                    type="button"
                  >
                    <svg
                      aria-hidden="true"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    >
                      <path
                        d="M4 8.5h3l1.5-2h7l1.5 2h3v10H4v-10Z"
                        strokeLinejoin="round"
                      />
                      <circle cx="12" cy="13.5" r="3.25" />
                    </svg>
                  </button>
                </div>
              )}
              {taskModalIsEditable && (
                <label className="task-format-control">
                  <span>Format:</span>
                  <select
                    className="task-format-select"
                    onChange={(event) =>
                      updateTaskDraft("format", event.target.value)
                    }
                    value={taskDraft.format}
                  >
                    <option value="proton">Task Proton</option>
                    <option value="tf">Task TF</option>
                  </select>
                </label>
              )}
            </div>
            {taskModalIsEditable ? (
              <div className="task-form">
                {taskFieldsByFormat[taskDraft.format].map((field) => (
                  <label className="task-modal-field" key={field.name}>
                    <span>{field.label}:</span>
                    <input
                      className="task-form-input"
                      maxLength={field.maxLength}
                      onChange={(event) =>
                        updateTaskDraft(field.name, event.target.value)
                      }
                      type={field.type ?? "text"}
                      value={taskDraft[field.name]}
                    />
                  </label>
                ))}
                <label className="task-modal-field">
                  <span>Routes:</span>
                  <input
                    className="task-form-input"
                    maxLength={1000}
                    onChange={(event) =>
                      updateTaskDraft("routes", event.target.value)
                    }
                    type="text"
                    value={taskDraft.routes}
                  />
                </label>
                <div className="task-routes-section">
                  <ol aria-label="Task list" className="task-routes-list">
                    {taskDraft.routeItems.map((route, index) => (
                      <li className="task-route-item" key={index}>
                        <span aria-hidden="true">{index + 1}.</span>
                        <input
                          aria-label={`Task list item ${index + 1}`}
                          className="task-form-input"
                          maxLength={1000}
                          onChange={(event) =>
                            updateTaskRoute(index, event.target.value)
                          }
                          type="text"
                          value={route}
                        />
                        {taskDraft.routeItems.length > 1 && (
                          <button
                            aria-label={`Remove task list item ${index + 1}`}
                            className="task-route-remove"
                            onClick={() => removeTaskRoute(index)}
                            type="button"
                          >
                            Remove
                          </button>
                        )}
                      </li>
                    ))}
                  </ol>
                  <button
                    className="task-route-add"
                    onClick={addTaskRoute}
                    type="button"
                  >
                    + Add item
                  </button>
                </div>
                <label className="task-modal-field task-total-do">
                  <span>Total DO:</span>
                  <input
                    className="task-form-input"
                    maxLength={200}
                    onChange={(event) =>
                      updateTaskDraft("totalDO", event.target.value)
                    }
                    type="text"
                    value={taskDraft.totalDO}
                  />
                </label>
              </div>
            ) : (
              <div className="task-view">
                {[
                  ...taskFieldsByFormat[taskDraft.format].map((field) => [
                    `${field.label}:`,
                    taskDraft[field.name],
                  ]),
                  ["Routes:", taskDraft.routes],
                ].map(([label, value]) => (
                  <div className="task-view-row" key={label}>
                    <span>{label}</span>
                    <span>{value || "—"}</span>
                  </div>
                ))}
                {taskDraft.routeItems.some((route) => route.trim()) && (
                  <ol className="task-view-list">
                    {taskDraft.routeItems
                      .filter((route) => route.trim())
                      .map((route, index) => (
                        <li key={`${route}-${index}`}>{route}</li>
                      ))}
                  </ol>
                )}
                <div className="task-view-row task-view-total-do">
                  <span>Total DO:</span>
                  <span>{taskDraft.totalDO || "—"}</span>
                </div>
              </div>
            )}
            {(taskModalIsEditable || taskScreenshotError || taskCopyStatus) && (
              <div className="task-modal-actions">
                {taskScreenshotError && (
                  <span
                    className="task-screenshot-error"
                    data-html2canvas-ignore="true"
                    role="status"
                  >
                    {taskScreenshotError}
                  </span>
                )}
                {taskCopyStatus && (
                  <span
                    className={
                      taskCopyError
                        ? "task-screenshot-error"
                        : "task-copy-status"
                    }
                    data-html2canvas-ignore="true"
                    role="status"
                  >
                    {taskCopyStatus}
                  </span>
                )}
                {taskModalIsEditable && (
                  <>
                    <button
                      className="task-modal-cancel"
                      onClick={() => setTaskModalRowId(null)}
                      type="button"
                    >
                      Cancel
                    </button>
                    <button
                      className="task-modal-save"
                      onClick={saveTaskDraft}
                      type="button"
                    >
                      Done
                    </button>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}
      {isDirty && (
        <div className="save-actions">
          <button
            className="cancel-button"
            disabled={isSaving || isLoading}
            onClick={cancelChanges}
            type="button"
          >
            Cancel
          </button>
          <button
            aria-busy={isSaving}
            className="save-button"
            disabled={isSaving || isLoading}
            onClick={saveSchedule}
            type="button"
          >
            {isSaving ? "Saving..." : "Save"}
          </button>
        </div>
      )}
    </main>
  );
}

export default App;
