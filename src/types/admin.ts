export interface LocationOption {
  id: string;
  name: string;
  costCenterCode: string;
}

export interface EmployeeMetric {
  employee: {
    id: string;
    name: string;
    documentNumber: string;
    email?: string | null;
    user?: { email?: string | null; status?: string } | null;
    role: "COACH" | "COACH_PRO" | "ASEADOR" | "ASESOR";
    baseSalary: number;
    isActive?: boolean;
    locationId?: string | null;
    location?: {
      id: string;
      name: string;
      costCenterCode: string;
    } | null;
  };
  metrics: {
    totalHoursWorked: number;
    totalOvertimeHours: number;
    totalHolidayHours: number;
    totalPayment: number;
    shiftsCount: number;
  };
  workLogs: Array<{
    id: string;
    employeeId: string;
    date: string;
    shiftType: "AM" | "PM" | "PARTIDO" | "INTERMEDIO";
    startTime1: string;
    endTime1: string;
    startTime2?: string | null;
    endTime2?: string | null;
    authorizedBy: string;
    hoursWorked: number;
    isHoliday: boolean;
    isClosed?: boolean;
    totalPayment: number;
    createdAt: string;
    locationId?: string | null;
    location?: {
      id: string;
      name: string;
      costCenterCode: string;
    } | null;
  }>;
}

export interface PeriodStatusItem {
  id?: string;
  periodCode?: string;
  status?: "EN_CURSO" | "CERRADA" | "PAGADA";
  closedAt?: string | null;
  closedByEmail?: string | null;
  paidAt?: string | null;
  paidByEmail?: string | null;
}
