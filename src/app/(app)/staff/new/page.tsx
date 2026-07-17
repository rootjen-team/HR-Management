import { StaffForm } from "@/components/staff/staff-form";
import { PageHeader } from "@/components/layout/page-header";

export default function NewStaffPage() {
  return (
    <div className="max-w-3xl space-y-4 sm:space-y-6">
      <PageHeader
        title="Add New Staff"
        description="Employee number is assigned automatically after creation."
      />
      <StaffForm />
    </div>
  );
}
