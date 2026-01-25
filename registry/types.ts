
import React from 'react';
import { UserRole } from '../types';

export interface Feature {
    id: string; // Corresponds to activeView ID
    path?: string; // Optional URL path for future routing
    component: React.ComponentType<any>;
    roles: UserRole[]; // RBAC
    // Maps global store state to component specific props
    propsMapper?: (stores: any) => Record<string, any>;
}
