import { redirect } from "next/navigation";

export default function ReportsIndexPage() {
  redirect("/attendance/reports/today");
}
