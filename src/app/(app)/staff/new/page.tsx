import { StaffForm } from "@/components/staff/staff-form";

export default function NewStaffPage() {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold">Add New Staff</h1>
        <p className="text-muted-foreground">Create a new employee record</p>
      </div>
      <StaffForm />
    </div>
  );
}
