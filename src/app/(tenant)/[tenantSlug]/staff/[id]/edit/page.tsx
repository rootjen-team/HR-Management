import { StaffForm } from "@/components/staff/staff-form";
import { PageHeader } from "@/components/layout/page-header";

export default async function EditStaffPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <div className="space-y-4 sm:space-y-6 max-w-3xl">
      <PageHeader title="Edit Staff" description="Update employee record" />
      <StaffForm staffId={id} />
    </div>
  );
}
