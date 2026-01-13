import React, { useContext } from 'react';
import { UserContext } from '../../context/UserContext';
import TeacherHome from '../TeacherHome';
import AdminHome from '../AdminHome';
import ParentHome from '../ParentHome';

export default function DashboardTab() {
  const { user } = useContext(UserContext);

  if (user?.type === 'teacher') {
    return <TeacherHome />;
  }

  if (user?.type === 'admin') {
    return <AdminHome />;
  }

  return <ParentHome />;
}
