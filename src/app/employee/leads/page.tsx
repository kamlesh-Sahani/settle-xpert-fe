"use client";

import { useState } from "react";
import DynamicHeader from "@/common/dynamic/DynamicHeader";
import DynamicTable from "@/common/dynamic/DynamicTable/DynamicTable";
import ButtonField from "@/common/basic/ButtonField";
import { PlusOutlined, UploadOutlined } from "@ant-design/icons";
import { usePermission } from "@/components/auth/PermissionGuard";
import BulkLeadImportModal from "./components/BulkLeadImportModal";
import CreateLeadModal from "./components/CreateLeadModal";

const filterKey = "leads-list";

export default function LeadsPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const canCreateLead = usePermission("lead:create");

  const rightSection = canCreateLead ? (
    <div className="flex items-center gap-2.5">
      <ButtonField
        type="default"
        icon={<UploadOutlined />}
        onClick={() => setIsImportModalOpen(true)}
        className="font-medium px-3.5 text-xs h-9 text-slate-700 bg-white border-slate-200 hover:bg-slate-50"
      >
        Import Leads
      </ButtonField>
      <ButtonField
        type="primary"
        icon={<PlusOutlined />}
        onClick={() => setIsCreateModalOpen(true)}
        className="bg-primary text-white hover:bg-primary-hover font-medium px-4 text-xs h-9"
      >
        Add Lead
      </ButtonField>
    </div>
  ) : undefined;

  return (
    <div className="flex flex-col h-full bg-background w-full">
      <DynamicHeader
        title="Leads"
        filterKey={filterKey}
        searchPlaceholder="Search leads by name, phone, email, lender..."
        rightSection={rightSection}
        onRefresh={() => setRefreshTrigger((prev) => prev + 1)}
      />

      {/* Dynamic Table Area */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <DynamicTable
          filterKey={filterKey}
          refreshTrigger={refreshTrigger}
          paginationType="cursor"
          apiData={{
            apiUrl: "/api/v1/lead/list",
            apiType: "post",
          }}
        />
      </div>

      {/* Create Lead Modal */}
      <CreateLeadModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
      />

      {/* Bulk Lead Import Modal */}
      <BulkLeadImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
      />
    </div>
  );
}
