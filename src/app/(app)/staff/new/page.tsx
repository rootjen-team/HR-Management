import { StaffForm } from "@/components/staff/staff-form";

export default function NewStaffPage() {
  return (
    <div className="max-w-3xl space-y-4">
      <div>
        <h1 className="text-lg font-semibold sm:text-xl lg:text-2xl">Add New Staff</h1>
        <p className="hidden md:block text-sm text-muted-foreground mt-1">
          Employee number is assigned automatically after creation.
        </p>
      </div>
      <StaffForm />
    </div>
  );
}
