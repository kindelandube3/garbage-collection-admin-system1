# invcflow — Company Staff User Guide (Task T6)

*Smarter Waste Management. Cleaner Communities.*

Welcome to **invcflow**. This short guide explains how company staff use the platform for daily garbage collection operations, customer billing, payments, and WhatsApp notices.

---

## 1. Signing In & Roles
1. Open the invcflow homepage (`/`) and click **Staff Sign In** (`/login`).
2. Enter your company email and password.
3. Your sidebar automatically shows only the modules allowed for your role:
   - **Administrator:** Full access to all modules, settings, staff accounts, and the Audit Trail.
   - **Finance:** Dashboard, Customers, Statements, Plans, Monthly Bills, Payments, Finance Reports, and WhatsApp notices.
   - **Operations / Supervisor:** Dashboard, Collection Tracking, Schedules, Requests, Areas, Fleet, Drivers, Disposal, and Complaints.
   - **Fleet Manager:** Garbage Trucks, Maintenance/Fuel logs, Drivers & Crew, and Tracking.
   - **Customer Support:** Customers, Collection Requests, Complaints & Feedback, and Notifications.

---

## 2. Managing Areas, Plans & Customers
- **Operating Areas (`/areas`):** View each area's regular collection day (e.g., Monday for Northside Estates) and add or edit areas.
- **Plans & Tariffs (`/plans`):** Maintain monthly rates (e.g., Household `ZMW 150.00/mo`, Business `ZMW 450.00/mo`). Monthly bill runs read directly from these rates.
- **Customers (`/customers`):**
  - Search by name or WhatsApp number, or filter by area and status.
  - Click **+ Add Customer** to register a single household or business.
  - Click **Import CSV** to upload a spreadsheet; invalid phone numbers or rows are reported clearly without blocking valid rows.
  - Click **Statement** on any customer row to view or print their full bills and payments ledger.
  - Click **Deactivate** to stop future monthly bills without deleting historical records.

---

## 3. Running Monthly Bills & Recording Payments
- **Run Monthly Bills (`/bills`):**
  1. Click **+ Run Monthly Bills** and confirm the billing month.
  2. One click generates bills for all active customers. Re-running the same month safely skips already-billed customers (no double billing).
- **Record a Payment (`/bills`):**
  1. Click **Record Payment** on any unpaid or part-paid bill.
  2. Enter the amount received and payment method (`Cash`, `Mobile Money`, or `Bank`).
  3. Partial payments automatically mark the bill **`Part Paid`**; paying the remaining balance marks it **`Paid`**. Overpayments above the remaining balance are automatically blocked.
- **Finance Reports (`/finance`):** Filter Paid, Part Paid, Unpaid, and Overdue totals by area and month, then click **Export CSV** for accounting.

---

## 4. Sending WhatsApp Notices (`/messages`)
- **Four Supported Notice Types:**
  1. **Bills Ready** (also triggerable right after a bill run on `/bills`).
  2. **Bill Due in 5 Days** (targets unpaid bills due within the next 5 days).
  3. **Collection Coming to Your Area** (send now or schedule for the collection day).
  4. **Missed or Delayed Collection** (includes the new pickup date).
- **Recipient Picker:** Choose a single customer, an area, unpaid customers only, or everyone — the live count updates before you send.
- **STOP Opt-Out Protection:** Customers who reply `STOP` are flagged as opted out and are automatically excluded from future sends.
- **Delivery Log:** Check each message's status (`Queued`, `Sent`, `Delivered`, `Read`, or `Failed`) per customer and per batch.

---

## 5. Daily Collection Operations, Fleet & Disposal
- **Schedules (`/schedules`) & Tracking (`/tracking`):** Define recurring weekly routes, generate daily dispatches, assign an available truck and driver, and update status (`Scheduled → Assigned → In Progress → Completed / Missed`). Trucks under maintenance cannot be assigned.
- **Fleet (`/fleet`) & Drivers (`/drivers`):** Track vehicle availability, log maintenance/fuel costs in ZMW, and watch for 30-day driver licence-expiry warnings.
- **Waste Disposal (`/disposal`) & Analytics (`/analytics`):** Log facility drop-offs to reconcile collected vs. disposed tonnage and export reports.
- **Complaints (`/complaints`) & Notifications (`/notifications`):** Track customer tickets through resolution and monitor operational alerts.
- **Audit Trail (`/admin`):** Administrators can review who created bills, recorded payments, and sent notices.
