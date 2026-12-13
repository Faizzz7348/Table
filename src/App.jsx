import React, { useEffect, useRef, useState } from "react";

const fields = [
  { name: "loadingDate", label: "Load Time", type: "date", className: "date-input" },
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

function createEmptyRow(id) {
  return {
    id,
    loadingDate: "",
    truckNo: "",
    company: "",
    location: "",
    salary: "",
    additionalPay: "",
    remark: "",
  };
}

function formatPrintDate(value) {
  if (!value) {
    return "";
  }

  const [, month, day] = value.split("-").map(Number);
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${monthNames[month - 1]} ${day}`;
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

function formatPrintMonth(value) {
  if (!value) {
    return "";
  }

  const [year, month] = value.split("-").map(Number);
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${monthNames[month - 1]} ${year}`;
}

function App() {
  const [rows, setRows] = useState([]);
  const [name, setName] = useState("");
  const [month, setMonth] = useState("");
  const [advance, setAdvance] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [saveError, setSaveError] = useState(false);
  const nextRowId = useRef(1);
  const changeVersion = useRef(0);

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
          setName(result.name);
          setMonth(result.month);
          setAdvance(formatAmount(result.advance));
          setRows(
            result.rows.map((row) => ({
              ...createEmptyRow(nextRowId.current++),
              ...row,
              salary: formatAmount(row.salary),
              additionalPay: formatAmount(row.additionalPay),
            })),
          );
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

  function addRow() {
    setRows((currentRows) => [
      ...currentRows,
      createEmptyRow(nextRowId.current++),
    ]);
    markChanged();
  }

  function updateRow(id, field, value) {
    setRows((currentRows) =>
      currentRows.map((row) =>
        row.id === id ? { ...row, [field]: value } : row,
      ),
    );
    markChanged();
  }

  function moveRow(index, direction) {
    setRows((currentRows) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= currentRows.length) {
        return currentRows;
      }

      const reorderedRows = [...currentRows];
      [reorderedRows[index], reorderedRows[targetIndex]] = [
        reorderedRows[targetIndex],
        reorderedRows[index],
      ];
      return reorderedRows;
    });
    markChanged();
  }

  function deleteRow(id) {
    if (!window.confirm("Remove this row from the schedule?")) {
      return;
    }

    setRows((currentRows) => currentRows.filter((row) => row.id !== id));
    markChanged();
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
    setIsSaving(true);
    setSaveMessage("");
    setSaveError(false);

    try {
      const response = await fetch("/api/schedules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          month,
          advance,
          rows: rows.map(({ id: _id, ...row }) => row),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error ?? "Could not save the schedule.");
      }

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
        <div>
          <p className="eyebrow">Operations</p>
          <h1>Loading Schedule</h1>
          <p className="subtitle">
            Manage truck details, locations, and payments.
          </p>
        </div>
        <div className="header-actions">
          <button
            className="print-button"
            onClick={() => window.print()}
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
            Print
          </button>
          <button className="add-row" onClick={addRow} type="button">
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
            Add row
          </button>
        </div>
      </header>

      <section className="table-card" aria-label="Loading schedule entries">
        <div className="schedule-details">
          <label className="schedule-field">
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
          <label className="schedule-field">
            <span>Month:</span>
            <input
              disabled={isLoading}
              onChange={(event) => {
                setMonth(event.target.value);
                markChanged();
              }}
              required
              type="month"
              value={month}
            />
            <span className="schedule-print-value">{formatPrintMonth(month)}</span>
          </label>
          <label className="schedule-field">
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
              <col className="print-col-remark" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">No</th>
                {fields.map((field) => (
                  <th key={field.name} scope="col">
                    {field.label}
                  </th>
                ))}
                <th scope="col">Remark</th>
                <th className="screen-only action-column" scope="col">
                  Action
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td className="empty-state" colSpan={8}>
                    No schedule entries yet. Select “Add row” to get started.
                  </td>
                  <td className="screen-only action-column" />
                </tr>
              ) : (
                rows.map((row, index) => (
                  <tr key={row.id}>
                    <td className="row-number">{index + 1}</td>
                    {fields.map((field) => (
                      <td key={field.name}>
                        <input
                          aria-label={field.label}
                          className={field.className ?? ""}
                          disabled={isLoading}
                          min={field.type === "number" ? "0" : undefined}
                          onChange={(event) =>
                            updateRow(row.id, field.name, event.target.value)
                          }
                          placeholder={field.placeholder}
                          step={field.type === "number" ? "0.01" : undefined}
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
                            {formatPrintDate(row.loadingDate)}
                          </span>
                        )}
                      </td>
                    ))}
                    <td>
                      <textarea
                        aria-label="Remark"
                        disabled={isLoading}
                        onChange={(event) =>
                          updateRow(row.id, "remark", event.target.value)
                        }
                        placeholder="Add a remark"
                        rows="1"
                        value={row.remark}
                      />
                    </td>
                    <td className="screen-only action-column">
                      <div className="row-actions">
                        <button
                          aria-label={`Move row ${index + 1} up`}
                          className="row-action"
                          disabled={isLoading || index === 0}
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
                          disabled={isLoading || index === rows.length - 1}
                          onClick={() => moveRow(index, 1)}
                          title="Move down"
                          type="button"
                        >
                          <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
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
      {isDirty && (
        <button
          aria-busy={isSaving}
          className="save-button"
          disabled={isSaving || isLoading}
          onClick={saveSchedule}
          type="button"
        >
          {isSaving ? "Saving..." : "Save"}
        </button>
      )}
    </main>
  );
}

export default App;
