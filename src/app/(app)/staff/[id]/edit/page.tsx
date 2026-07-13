import { StaffForm } from "@/components/staff/staff-form";

export default async function EditStaffPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-3xl font-bold">Edit Staff</h1>
        <p className="text-muted-foreground">Update employee record</p>
      </div>
      <StaffForm staffId={id} />
    </div>
  );
}
