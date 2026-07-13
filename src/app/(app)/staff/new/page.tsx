import { StaffForm } from "@/components/staff/staff-form";
import { UserPlus } from "lucide-react";

export default function NewStaffPage() {
  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <div className="rounded-xl border bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/20 dark:to-emerald-950/10 p-6">
        <div className="flex items-start gap-4">
          <div className="rounded-full bg-primary/10 p-3">
            <UserPlus className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Add New Staff</h1>
            <p className="text-muted-foreground mt-1">
              Fill in the details below. Employee number will be assigned automatically after creation.
            </p>
          </div>
        </div>
      </div>
      <StaffForm />
    </div>
  );
}
