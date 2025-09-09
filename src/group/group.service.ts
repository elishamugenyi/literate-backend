import { Injectable, BadRequestException, InternalServerErrorException, ForbiddenException } from '@nestjs/common';
import { SupabaseService } from '../common/supabase.service';

@Injectable()
export class GroupService {
  constructor(private readonly supabaseService: SupabaseService) {}

  // Helper method to convert DD-MM-YYYY to ISO date string
  private convertDateToISO(dateString: string): string {
    const [day, month, year] = dateString.split('-');
    return `${year}-${month}-${day}`;
  }

  // =====================================================
  // ELDER'S QUORUM METHODS - Group Assignment Management
  // =====================================================

  async assignGroupToInstructor(assignGroupDto: any) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // First, create or update the instructor
      let instructorid: string;
      
      // Check if instructor already exists
      const { data: existingInstructor } = await supabase
        .from('instructor')
        .select('instructorid')
        .eq('instructoremail', assignGroupDto.instructoremail)
        .single();

      if (existingInstructor) {
        instructorid = existingInstructor.instructorid;
        
        // Update instructor information
        await supabase
          .from('instructor')
          .update({
            instructorname: assignGroupDto.instructorname,
            instructorphone: assignGroupDto.instructorphone,
            instructorspecialization: assignGroupDto.instructorspecialization,
            instructorbio: assignGroupDto.instructorbio,
            updated_at: new Date().toISOString()
          })
          .eq('instructorid', instructorid);
      } else {
        // Create new instructor
        const { data: newInstructor, error: instructorError } = await supabase
          .from('instructor')
          .insert({
            instructorname: assignGroupDto.instructorname,
            instructoremail: assignGroupDto.instructoremail,
            instructorphone: assignGroupDto.instructorphone,
            instructorspecialization: assignGroupDto.instructorspecialization,
            instructorbio: assignGroupDto.instructorbio
          })
          .select('instructorid')
          .single();

        if (instructorError) throw instructorError;
        instructorid = newInstructor.instructorid;
      }

      // Convert dates to ISO format for database
      const startDateISO = this.convertDateToISO(assignGroupDto.startdate);
      const endDateISO = this.convertDateToISO(assignGroupDto.enddate);

      // Create the group
      const { data: group, error: groupError } = await supabase
        .from('group')
        .insert({
          groupname: assignGroupDto.groupname,
          groupdescription: assignGroupDto.groupdescription,
          instructorid: instructorid,
          startdate: startDateISO,
          enddate: endDateISO,
          maxstudents: assignGroupDto.maxstudents || 20,
          status: 'active'
        })
        .select('*')
        .single();

      if (groupError) throw groupError;

      return {
        success: true,
        message: 'Group assigned successfully',
        data: {
          group,
          instructor: {
            instructorid: instructorid,
            instructorname: assignGroupDto.instructorname,
            instructoremail: assignGroupDto.instructoremail
          }
        }
      };
    } catch (error) {
      if (error.code === '23505') { // Unique constraint violation
        throw new BadRequestException('An instructor with this email already exists');
      }
      throw new InternalServerErrorException(`Failed to assign group: ${error.message}`);
    }
  }

  async getGroupAssignments(userid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Get the EQ member's ward
      const { data: user, error: userError } = await supabase
        .from('registered_users')
        .select('ward')
        .eq('id', userid)
        .single();

      if (userError || !user) {
        throw new BadRequestException('User not found in registered users');
      }

      if (!user.ward) {
        return { success: true, data: [] };
      }

      // Find instructors in the same ward via registered_users
      const { data: wardInstructors, error: wardInstructorsError } = await supabase
        .from('registered_users')
        .select('email')
        .eq('ward', user.ward)
        .eq('role', 'instructor');

      if (wardInstructorsError) throw wardInstructorsError;

      const instructorEmails = (wardInstructors || []).map(r => r.email).filter(Boolean);
      if (instructorEmails.length === 0) {
        return { success: true, data: [] };
      }

      // Map emails to instructor IDs
      const { data: instructors, error: instructorsError } = await supabase
        .from('instructor')
        .select('instructorid, instructoremail')
        .in('instructoremail', instructorEmails);

      if (instructorsError) throw instructorsError;

      const instructorIds = (instructors || []).map(i => i.instructorid).filter(Boolean);
      if (instructorIds.length === 0) {
        return { success: true, data: [] };
      }

      const { data: assignments, error } = await supabase
        .from('group')
        .select(`
          *,
          instructor:instructorid (
            instructorid,
            instructorname,
            instructoremail,
            instructorphone,
            instructorspecialization,
            instructorbio
          )
        `)
        .in('instructorid', instructorIds)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return {
        success: true,
        data: assignments
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to fetch group assignments: ${error.message}`);
    }
  }

  async updateGroupAssignment(groupid: string, updateData: any) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Add null checking for updateData
      if (!updateData || typeof updateData !== 'object') {
        throw new BadRequestException('Update data is required and must be an object');
      }

      console.log('Update data received:', updateData); // Debug log
      console.log('Group ID to update:', groupid); // Debug log

      // If updating instructor, handle instructor table updates
      if (updateData.instructorname || updateData.instructoremail) {
        console.log('Updating instructor information...'); // Debug log
        
        const { data: group, error: groupError } = await supabase
          .from('group')
          .select('instructorid')
          .eq('groupid', groupid)
          .single();

        if (groupError) {
          console.error('Error fetching group:', groupError); // Debug log
          throw new BadRequestException(`Failed to fetch group: ${groupError.message}`);
        }

        if (!group) {
          throw new BadRequestException('Group not found');
        }

        console.log('Group found:', group); // Debug log

        if (group.instructorid) {
          const instructorUpdates: any = {};
          if (updateData.instructorname) instructorUpdates.instructorname = updateData.instructorname;
          if (updateData.instructoremail) instructorUpdates.instructoremail = updateData.instructoremail;
          if (updateData.instructorphone) instructorUpdates.instructorphone = updateData.instructorphone;
          if (updateData.instructorspecialization) instructorUpdates.instructorspecialization = updateData.instructorspecialization;
          if (updateData.instructorbio) instructorUpdates.instructorbio = updateData.instructorbio;

          console.log('Instructor updates:', instructorUpdates); // Debug log

          const { error: instructorUpdateError } = await supabase
            .from('instructor')
            .update(instructorUpdates)
            .eq('instructorid', group.instructorid);

          if (instructorUpdateError) {
            console.error('Error updating instructor:', instructorUpdateError); // Debug log
            throw new BadRequestException(`Failed to update instructor: ${instructorUpdateError.message}`);
          }
        }
      }

      // Update group information
      const groupUpdates: any = {};
      if (updateData.groupname) groupUpdates.groupname = updateData.groupname;
      if (updateData.groupdescription) groupUpdates.groupdescription = updateData.groupdescription;
      if (updateData.startdate) groupUpdates.startdate = this.convertDateToISO(updateData.startdate);
      if (updateData.enddate) groupUpdates.enddate = this.convertDateToISO(updateData.enddate);
      if (updateData.maxstudents) groupUpdates.maxstudents = updateData.maxstudents;

      console.log('Group updates:', groupUpdates); // Debug log

      // Check if there are any group updates to make
      if (Object.keys(groupUpdates).length === 0) {
        return {
          success: true,
          message: 'No group updates to perform',
          data: null
        };
      }

      const { data: updatedGroup, error: groupUpdateError } = await supabase
        .from('group')
        .update(groupUpdates)
        .eq('groupid', groupid)
        .select('*')
        .single();

      if (groupUpdateError) {
        console.error('Error updating group:', groupUpdateError); // Debug log
        throw new BadRequestException(`Failed to update group: ${groupUpdateError.message}`);
      }

      return {
        success: true,
        message: 'Group assignment updated successfully',
        data: updatedGroup
      };
    } catch (error) {
      console.error('Error in updateGroupAssignment:', error); // Debug log
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(`Failed to update group assignment: ${error.message}`);
    }
  }

  async deleteGroupAssignment(groupid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Check if group has students
      const { data: students } = await supabase
        .from('student')
        .select('studentid')
        .eq('groupid', groupid);

      if (students && students.length > 0) {
        throw new BadRequestException('Cannot delete group with enrolled students. Please remove all students first.');
      }

      const { error } = await supabase
        .from('group')
        .delete()
        .eq('groupid', groupid);

      if (error) throw error;

      return {
        success: true,
        message: 'Group assignment deleted successfully'
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to delete group assignment: ${error.message}`);
    }
  }

  // =====================================================
  // INSTRUCTOR METHODS - Attendance Management
  // =====================================================

  async markAttendance(markAttendanceDto: any, userid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Get the user's email from registered_users table
      const { data: user, error: userError } = await supabase
        .from('registered_users')
        .select('email')
        .eq('id', userid)
        .single();

      if (userError || !user) {
        throw new BadRequestException('User not found in registered users');
      }

      // Get the instructor ID using the user's email
      const { data: instructor, error: instructorError } = await supabase
        .from('instructor')
        .select('instructorid')
        .eq('instructoremail', user.email)
        .single();

      if (instructorError || !instructor) {
        throw new BadRequestException('Instructor not found');
      }

      // Verify the instructor is assigned to this group
      const { data: group } = await supabase
        .from('group')
        .select('instructorid')
        .eq('groupid', markAttendanceDto.groupid)
        .single();

      if (!group || group.instructorid !== instructor.instructorid) {
        throw new ForbiddenException('You are not authorized to mark attendance for this group');
      }

      // Check if attendance record already exists for this student, group, and week
      const { data: existingAttendance } = await supabase
        .from('attendance')
        .select('*')
        .eq('studentid', markAttendanceDto.studentid)
        .eq('groupid', markAttendanceDto.groupid)
        .eq('weeknumber', markAttendanceDto.weeknumber)
        .single();

      if (existingAttendance) {
        // Update existing attendance
        const { data: updatedAttendance, error } = await supabase
          .from('attendance')
          .update({
            status: markAttendanceDto.status,
            attendancedate: markAttendanceDto.attendancedate,
            notes: markAttendanceDto.notes,
            recorded_by: instructor.instructorid,
            updated_at: new Date().toISOString()
          })
          .eq('id', existingAttendance.id)
          .select('*')
          .single();

        if (error) throw error;

        return {
          success: true,
          message: 'Attendance updated successfully',
          data: updatedAttendance
        };
      } else {
        // Create new attendance record
        const { data: newAttendance, error } = await supabase
          .from('attendance')
          .insert({
            studentid: markAttendanceDto.studentid,
            groupid: markAttendanceDto.groupid,
            weeknumber: markAttendanceDto.weeknumber,
            attendancedate: markAttendanceDto.attendancedate,
            status: markAttendanceDto.status,
            notes: markAttendanceDto.notes,
            recorded_by: instructor.instructorid
          })
          .select('*')
          .single();

        if (error) throw error;

        return {
          success: true,
          message: 'Attendance marked successfully',
          data: newAttendance
        };
      }
    } catch (error) {
      throw new InternalServerErrorException(`Failed to mark attendance: ${error.message}`);
    }
  }

  async getAttendance(groupid: string, weeknumber?: number) {
    const supabase = this.supabaseService.getDatabase();

    try {
      let query = supabase
        .from('attendance')
        .select(`
          *,
          student:studentid (
            studentid,
            studentname,
            studentemail,
            studentphone,
            status
          ),
          group:groupid (
            groupid,
            groupname,
            groupdescription,
            startdate,
            enddate
          )
        `)
        .eq('groupid', groupid);

      if (weeknumber) {
        query = query.eq('weeknumber', weeknumber);
      }

      const { data: attendance, error } = await query.order('weeknumber', { ascending: true });

      if (error) throw error;

      return {
        success: true,
        data: attendance
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to fetch attendance: ${error.message}`);
    }
  }

  async getAttendanceByWeek(groupid: string, weeknumber: number) {
    const supabase = this.supabaseService.getDatabase();

    try {
      const { data: attendance, error } = await supabase
        .from('attendance')
        .select(`
          *,
          student:studentid (
            studentid,
            studentname,
            studentemail,
            studentphone,
            status
          ),
          group:groupid (
            groupid,
            groupname,
            groupdescription,
            startdate,
            enddate
          )
        `)
        .eq('groupid', groupid)
        .eq('weeknumber', weeknumber)
        .order('student:studentid(studentname)', { ascending: true });

      if (error) throw error;

      return {
        success: true,
        data: attendance
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to fetch attendance for week ${weeknumber}: ${error.message}`);
    }
  }

  async getStudentsWithAttendanceForWeek(groupid: string, weeknumber: number) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // First, get all students in the group
      const { data: students, error: studentsError } = await supabase
        .from('student')
        .select(`
          studentid,
          studentname,
          studentemail,
          studentphone,
          status,
          enrollment_date
        `)
        .eq('groupid', groupid)
        .eq('status', 'enrolled')
        .order('studentname', { ascending: true });

      if (studentsError) throw studentsError;

      // Then, get attendance records for this week
      const { data: attendanceRecords, error: attendanceError } = await supabase
        .from('attendance')
        .select(`
          id,
          studentid,
          status,
          attendancedate,
          notes,
          recorded_by,
          created_at,
          updated_at
        `)
        .eq('groupid', groupid)
        .eq('weeknumber', weeknumber);

      if (attendanceError) throw attendanceError;

      // Create a map of student attendance for quick lookup
      const attendanceMap = new Map();
      attendanceRecords?.forEach(record => {
        attendanceMap.set(record.studentid, record);
      });

      // Combine students with their attendance status for this week
      const studentsWithAttendance = students?.map(student => ({
        ...student,
        attendance: attendanceMap.get(student.studentid) || null,
        hasAttendance: attendanceMap.has(student.studentid)
      }));

      return {
        success: true,
        data: {
          weeknumber,
          groupid,
          students: studentsWithAttendance,
          totalStudents: students?.length || 0,
          studentsWithAttendance: attendanceRecords?.length || 0
        }
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to fetch students with attendance for week ${weeknumber}: ${error.message}`);
    }
  }

  async markAttendanceForWeek(groupid: string, weeknumber: number, attendanceData: Array<{
    studentid: string;
    status: 'present' | 'absent' | 'late' | 'excused' | 'makeup';
    notes?: string;
  }>, userid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Get the user's email from registered_users table
      const { data: user, error: userError } = await supabase
        .from('registered_users')
        .select('email')
        .eq('id', userid)
        .single();

      if (userError || !user) {
        throw new BadRequestException('User not found in registered users');
      }

      // Get the instructor ID using the user's email
      const { data: instructor, error: instructorError } = await supabase
        .from('instructor')
        .select('instructorid')
        .eq('instructoremail', user.email)
        .single();

      if (instructorError || !instructor) {
        throw new BadRequestException('Instructor not found');
      }

      // Verify the instructor is assigned to this group
      const { data: group } = await supabase
        .from('group')
        .select('instructorid')
        .eq('groupid', groupid)
        .single();

      if (!group || group.instructorid !== instructor.instructorid) {
        throw new ForbiddenException('You are not authorized to mark attendance for this group');
      }

      const attendancedate = new Date().toISOString().split('T')[0]; // Current date in YYYY-MM-DD format
      const results: Array<{
        studentid: string;
        action: string;
        data?: any;
        error?: string;
      }> = [];

      for (const attendance of attendanceData) {
        try {
          // Check if attendance record already exists for this student, group, and week
          const { data: existingAttendance } = await supabase
            .from('attendance')
            .select('id')
            .eq('studentid', attendance.studentid)
            .eq('groupid', groupid)
            .eq('weeknumber', weeknumber)
            .single();

          if (existingAttendance) {
            // Update existing attendance
            const { data: updatedAttendance, error } = await supabase
              .from('attendance')
              .update({
                status: attendance.status,
                attendancedate,
                notes: attendance.notes,
                recorded_by: instructor.instructorid,
                updated_at: new Date().toISOString()
              })
              .eq('id', existingAttendance.id)
              .select('*')
              .single();

            if (error) throw error;

            results.push({
              studentid: attendance.studentid,
              action: 'updated',
              data: updatedAttendance
            });
          } else {
            // Create new attendance record
            const { data: newAttendance, error } = await supabase
              .from('attendance')
              .insert({
                studentid: attendance.studentid,
                groupid,
                weeknumber,
                attendancedate,
                status: attendance.status,
                notes: attendance.notes,
                recorded_by: instructor.instructorid
              })
              .select('*')
              .single();

            if (error) throw error;

            results.push({
              studentid: attendance.studentid,
              action: 'created',
              data: newAttendance
            });
          }
        } catch (error) {
          results.push({
            studentid: attendance.studentid,
            action: 'error',
            error: error.message
          });
        }
      }

      return {
        success: true,
        message: `Attendance marked for week ${weeknumber}`,
        data: {
          weeknumber,
          groupid,
          attendancedate,
          results
        }
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to mark attendance for week: ${error.message}`);
    }
  }

  async updateAttendance(attendanceid: string, updateData: any, userid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Get the user's email from registered_users table
      const { data: user, error: userError } = await supabase
        .from('registered_users')
        .select('email')
        .eq('id', userid)
        .single();

      if (userError || !user) {
        throw new BadRequestException('User not found in registered users');
      }

      // Get the instructor ID using the user's email
      const { data: instructor, error: instructorError } = await supabase
        .from('instructor')
        .select('instructorid')
        .eq('instructoremail', user.email)
        .single();

      if (instructorError || !instructor) {
        throw new BadRequestException('Instructor not found');
      }

      // Verify the instructor is authorized to update this attendance
      const { data: attendance } = await supabase
        .from('attendance')
        .select(`
          *,
          group:groupid (
            instructorid
          )
        `)
        .eq('id', attendanceid)
        .single();

      if (!attendance || attendance.group.instructorid !== instructor.instructorid) {
        throw new ForbiddenException('You are not authorized to update this attendance record');
      }

      const updates: any = {};
      if (updateData.status) updates.status = updateData.status;
      if (updateData.attendancedate) updates.attendancedate = updateData.attendancedate;
      if (updateData.weeknumber !== undefined) updates.weeknumber = updateData.weeknumber;
      if (updateData.notes !== undefined) updates.notes = updateData.notes;
      updates.updated_at = new Date().toISOString();

      const { data: updatedAttendance, error } = await supabase
        .from('attendance')
        .update(updates)
        .eq('id', attendanceid)
        .select(`
          *,
          student:studentid (
            studentid,
            studentname,
            studentemail,
            studentphone,
            status
          ),
          group:groupid (
            groupid,
            groupname,
            groupdescription,
            startdate,
            enddate
          )
        `)
        .single();

      if (error) throw error;

      return {
        success: true,
        message: 'Attendance updated successfully',
        data: updatedAttendance
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to update attendance: ${error.message}`);
    }
  }

  async getInstructorGroups(userid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Get the user's email from registered_users table
      const { data: user, error: userError } = await supabase
        .from('registered_users')
        .select('email')
        .eq('id', userid)
        .single();

      if (userError || !user) {
        throw new BadRequestException('User not found in registered users');
      }

      // Get the instructor ID using the user's email
      const { data: instructor, error: instructorError } = await supabase
        .from('instructor')
        .select('instructorid')
        .eq('instructoremail', user.email)
        .single();

      if (instructorError || !instructor) {
        throw new BadRequestException('Instructor not found');
      }

      // Get groups assigned to this instructor
      const { data: groups, error } = await supabase
        .from('group')
        .select(`
          *,
          students:student (
            studentid,
            studentname,
            studentemail,
            status
          )
        `)
        .eq('instructorid', instructor.instructorid)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return {
        success: true,
        data: groups
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(`Failed to fetch instructor groups: ${error.message}`);
    }
  }

  async getInstructorStudents(userid: string, groupid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Get the user's email from registered_users table
      const { data: user, error: userError } = await supabase
        .from('registered_users')
        .select('email')
        .eq('id', userid)
        .single();

      if (userError || !user) {
        throw new BadRequestException('User not found in registered users');
      }

      // Get the instructor ID using the user's email
      const { data: instructor, error: instructorError } = await supabase
        .from('instructor')
        .select('instructorid')
        .eq('instructoremail', user.email)
        .single();

      if (instructorError || !instructor) {
        throw new BadRequestException('Instructor not found');
      }

      // Verify the group belongs to the instructor
      const { data: group, error: groupError } = await supabase
        .from('group')
        .select('groupid')
        .eq('groupid', groupid)
        .eq('instructorid', instructor.instructorid)
        .single();

      if (groupError || !group) {
        throw new BadRequestException('Group not found or you are not authorized to view students in this group');
      }

      // Get students in the group
      const { data: students, error } = await supabase
        .from('student')
        .select(`
          *,
          attendance:attendance (
            id,
            weeknumber,
            status,
            attendancedate,
            notes
          )
        `)
        .eq('instructorid', instructor.instructorid)
        .eq('groupid', groupid)
        .order('studentname', { ascending: true });

      if (error) throw error;

      return {
        success: true,
        data: students
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(`Failed to fetch instructor students: ${error.message}`);
    }
  }

  // =====================================================
  // STUDENT METHODS - Group Search and Enrollment
  // =====================================================

  async searchAvailableGroups(searchCriteria: any) {
    const supabase = this.supabaseService.getDatabase();

    try {
      let query = supabase
        .from('group')
        .select(`
          *,
          instructor:instructorid (
            instructorid,
            instructorname,
            instructoremail,
            instructorspecialization
          )
        `)
        .eq('status', 'active')
        .lt('currentstudents', 100);

      if (searchCriteria.specialization) {
        query = query.eq('instructor.instructorspecialization', searchCriteria.specialization);
      }

      if (searchCriteria.startdate) {
        query = query.gte('startdate', searchCriteria.startdate);
      }

      if (searchCriteria.enddate) {
        query = query.lte('enddate', searchCriteria.enddate);
      }

      if (searchCriteria.maxstudents) {
        query = query.lte('maxstudents', searchCriteria.maxstudents);
      }

      const { data: groups, error } = await query.order('startdate', { ascending: true });

      if (error) throw error;

      return {
        success: true,
        data: groups
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to search groups: ${error.message}`);
    }
  }

  async getAvailableGroups(userid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Get the student's ward from registered_users
      const { data: user, error: userError } = await supabase
        .from('registered_users')
        .select('ward, email')
        .eq('id', userid)
        .single();

      if (userError || !user) {
        throw new BadRequestException('User not found in registered users');
      }

      if (!user.ward) {
        // No ward assigned, return empty list
        return { success: true, data: [] };
      }

      // Find all instructor emails in the same ward
      const { data: wardInstructors, error: wardInstructorsError } = await supabase
        .from('registered_users')
        .select('email')
        .eq('ward', user.ward)
        .eq('role', 'instructor');

      if (wardInstructorsError) throw wardInstructorsError;

      const instructorEmails = (wardInstructors || []).map(r => r.email).filter(Boolean);
      if (instructorEmails.length === 0) {
        return { success: true, data: [] };
      }

      // Map emails to instructor IDs
      const { data: instructors, error: instructorsError } = await supabase
        .from('instructor')
        .select('instructorid, instructoremail')
        .in('instructoremail', instructorEmails);

      if (instructorsError) throw instructorsError;

      const instructorIds = (instructors || []).map(i => i.instructorid).filter(Boolean);
      if (instructorIds.length === 0) {
        return { success: true, data: [] };
      }

      // Fetch active groups for instructors in the same ward
      const { data: groups, error } = await supabase
        .from('group')
        .select(`
          *,
          instructor:instructorid (
            instructorid,
            instructorname,
            instructoremail,
            instructorspecialization,
            instructorbio
          )
        `)
        .eq('status', 'active')
        .lt('currentstudents', 100)
        .in('instructorid', instructorIds)
        .order('startdate', { ascending: true });

      if (error) throw error;

      return {
        success: true,
        data: groups
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to fetch available groups: ${error.message}`);
    }
  }

  async joinGroup(joinGroupDto: any, userid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // First, check if the student exists in registered_users table
      const { data: registeredUser, error: userError } = await supabase
        .from('registered_users')
        .select('*')
        .eq('email', joinGroupDto.studentemail)
        .eq('name', joinGroupDto.studentname)
        .single();

      if (userError || !registeredUser) {
        throw new BadRequestException('Student not found in registered users. Please ensure the name and email match your registration.');
      }

      // Check if group exists and has available spots
      const { data: group, error: groupError } = await supabase
        .from('group')
        .select('*')
        .eq('groupid', joinGroupDto.groupid)
        .eq('status', 'active')
        .single();

      if (groupError || !group) {
        throw new BadRequestException('Group not found or not available');
      }

      if (group.currentstudents >= group.maxstudents) {
        throw new BadRequestException('Group is full');
      }

      // Check if student is already enrolled in an active group
      const { data: existingEnrollment } = await supabase
        .from('student')
        .select('studentid')
        .eq('studentemail', joinGroupDto.studentemail)
        .in('status', ['enrolled', 'active'])
        .single();

      if (existingEnrollment) {
        throw new BadRequestException('Student is already enrolled in an active group');
      }

      // Get instructor ID from the group
      const instructorid = group.instructorid;

      // Enroll the student using the table structure you provided
      const { data: student, error: studentError } = await supabase
        .from('student')
        .insert({
          studentname: joinGroupDto.studentname,
          studentemail: joinGroupDto.studentemail,
          studentphone: joinGroupDto.studentphone,
          groupid: joinGroupDto.groupid,
          instructorid: instructorid,
          notes: joinGroupDto.notes,
          status: 'enrolled'
        })
        .select('*')
        .single();

      if (studentError) throw studentError;

      // Update group current students count
      await supabase
        .from('group')
        .update({ currentstudents: group.currentstudents + 1 })
        .eq('groupid', joinGroupDto.groupid);

      return {
        success: true,
        message: 'Student enrolled successfully',
        data: {
          student,
          registeredUser: {
            name: registeredUser.name,
            email: registeredUser.email,
            role: registeredUser.role,
            ward: registeredUser.ward
          }
        }
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(`Failed to join group: ${error.message}`);
    }
  }

  async getStudentEnrollment(userid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Get user email from registered_users table using the authenticated user ID
      const { data: user, error: userError } = await supabase
        .from('registered_users')
        .select('email')
        .eq('id', userid)
        .single();

      if (userError || !user) {
        throw new BadRequestException('User not found in registered users');
      }

      // Get student enrollments using the user's email
      const { data: enrollment, error } = await supabase
        .from('student')
        .select(`
          *,
          group:groupid (
            groupid,
            groupname,
            groupdescription,
            startdate,
            enddate,
            instructor:instructorid (
              instructorid,
              instructorname,
              instructoremail,
              instructorspecialization
            )
          )
        `)
        .eq('studentemail', user.email)
        .order('enrollment_date', { ascending: false });

      if (error) throw error;

      return {
        success: true,
        data: enrollment
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(`Failed to fetch student enrollment: ${error.message}`);
    }
  }

  async getStudentAttendanceReport(userid: string, groupid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Get user email from registered_users table using the authenticated user ID
      const { data: user, error: userError } = await supabase
        .from('registered_users')
        .select('email')
        .eq('id', userid)
        .single();

      if (userError || !user) {
        throw new BadRequestException('User not found in registered users');
      }

      // Get attendance records for the specific group and student
      const { data: attendance, error } = await supabase
        .from('attendance')
        .select(`
          *,
          group:groupid (
            groupid,
            groupname
          )
        `)
        .eq('groupid', groupid)
        .eq('studentid', user.email)
        .order('weeknumber', { ascending: true });

      if (error) throw error;

      return {
        success: true,
        data: attendance
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(`Failed to fetch attendance report: ${error.message}`);
    }
  }

  // =====================================================
  // GENERAL METHODS
  // =====================================================

  async getInstructors() {
    const supabase = this.supabaseService.getDatabase();

    try {
      const { data: instructors, error } = await supabase
        .from('instructor')
        .select('*')
        .eq('is_active', true)
        .order('instructorname', { ascending: true });

      if (error) throw error;

      return {
        success: true,
        data: instructors
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to fetch instructors: ${error.message}`);
    }
  }

  async getAllGroups() {
    const supabase = this.supabaseService.getDatabase();

    try {
      const { data: groups, error } = await supabase
        .from('group')
        .select(`
          *,
          instructor:instructorid (
            instructorid,
            instructorname,
            instructoremail,
            instructorspecialization
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      return {
        success: true,
        data: groups
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to fetch groups: ${error.message}`);
    }
  }

  async getGroupDetails(groupid: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      const { data: group, error } = await supabase
        .from('group')
        .select(`
          *,
          instructor:instructorid (
            instructorid,
            instructorname,
            instructoremail,
            instructorphone,
            instructorspecialization,
            instructorbio
          ),
          students:student (
            studentid,
            studentname,
            studentemail,
            status,
            enrollment_date
          )
        `)
        .eq('groupid', groupid)
        .single();

      if (error) throw error;

      return {
        success: true,
        data: group
      };
    } catch (error) {
      throw new InternalServerErrorException(`Failed to fetch group details: ${error.message}`);
    }
  }

  async getMyGroupDetails(userid: string, studentemailOverride?: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Determine target email without consulting registered_users
      let targetEmail: string | null = null;

      if (studentemailOverride && typeof studentemailOverride === 'string') {
        targetEmail = studentemailOverride;
      } else {
        // Try to derive student's email directly from student table using the authenticated user id
        const { data: studentIdentity, error: studentIdentityError } = await supabase
          .from('student')
          .select('studentemail')
          .eq('studentid', userid)
          .single();

        if (!studentIdentityError && studentIdentity?.studentemail) {
          targetEmail = studentIdentity.studentemail;
        }
      }

      if (!targetEmail) {
        throw new BadRequestException('studentemail is required or must exist in student table for the current user');
      }

      // Find active or most recent student enrollment for this email
      let { data: student, error: studentError } = await supabase
        .from('student')
        .select('*')
        .eq('studentemail', targetEmail)
        .in('status', ['enrolled', 'active'])
        .order('enrollment_date', { ascending: false })
        .limit(1)
        .single();

      if (studentError || !student) {
        // fallback: pick most recent enrollment if no active/enrolled
        const { data: recentStudent, error: recentError } = await supabase
          .from('student')
          .select('*')
          .eq('studentemail', targetEmail)
          .order('enrollment_date', { ascending: false })
          .limit(1)
          .single();

        if (recentError || !recentStudent) {
          throw new BadRequestException('No enrollment found for this user');
        }
        student = recentStudent;
      }

      // Get group details
      const { data: group, error: groupError } = await supabase
        .from('group')
        .select('*')
        .eq('groupid', student.groupid)
        .single();

      if (groupError || !group) {
        throw new BadRequestException('Group not found for this enrollment');
      }

      // Get instructor details
      const { data: instructor, error: instructorError } = await supabase
        .from('instructor')
        .select('*')
        .eq('instructorid', group.instructorid)
        .single();

      if (instructorError || !instructor) {
        throw new BadRequestException('Instructor not found for this group');
      }

      // Get attendance records for this student and group
      const { data: attendanceRecords, error: attendanceError } = await supabase
        .from('attendance')
        .select('id, weeknumber, attendancedate, status, notes, created_at, updated_at')
        .eq('groupid', group.groupid)
        .eq('studentid', student.studentid)
        .order('weeknumber', { ascending: true });

      if (attendanceError) {
        throw new BadRequestException('Failed to fetch attendance records');
      }

      // Build weeks 1..12 with lookup
      const byWeekMap = new Map<number, any>();
      (attendanceRecords || []).forEach((rec) => byWeekMap.set(rec.weeknumber, rec));
      const attendanceByWeek = Array.from({ length: 12 }, (_, i) => {
        const wk = i + 1;
        const rec = byWeekMap.get(wk) || null;
        return {
          weeknumber: wk,
          status: rec?.status ?? null,
          attendancedate: rec?.attendancedate ?? null,
          notes: rec?.notes ?? null,
          id: rec?.id ?? null,
        };
      });

      // Summary counts
      const summaryCounts = {
        present: 0,
        absent: 0,
        late: 0,
        excused: 0,
        makeup: 0,
      } as Record<string, number>;
      (attendanceRecords || []).forEach((rec) => {
        if (rec.status && summaryCounts.hasOwnProperty(rec.status)) {
          summaryCounts[rec.status] += 1;
        }
      });

      return {
        success: true,
        data: {
          student: {
            studentid: student.studentid,
            studentname: student.studentname,
            studentemail: student.studentemail,
            status: student.status,
            enrollment_date: student.enrollment_date,
          },
          group: {
            groupid: group.groupid,
            groupname: group.groupname,
            groupdescription: group.groupdescription,
            startdate: group.startdate,
            enddate: group.enddate,
            maxstudents: group.maxstudents,
            currentstudents: group.currentstudents,
            status: group.status,
          },
          instructor: {
            instructorid: instructor.instructorid,
            instructorname: instructor.instructorname,
            instructoremail: instructor.instructoremail,
            instructorphone: instructor.instructorphone,
            instructorspecialization: instructor.instructorspecialization,
            instructorbio: instructor.instructorbio,
          },
          attendanceByWeek,
          summaryCounts,
        },
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new InternalServerErrorException(`Failed to fetch group details: ${error.message}`);
    }
  }

  async getStakeReports(userid: string, groupname?: string, wardFilter?: string) {
    const supabase = this.supabaseService.getDatabase();

    try {
      // Pull all registered users (for ward mapping) once
      const { data: regUsers, error: regErr } = await supabase
        .from('registered_users')
        .select('email, ward');
      if (regErr) throw regErr;
      const emailToWard = new Map<string, string>((regUsers || []).map(u => [u.email, u.ward]));

      // Fetch all instructors
      const { data: instructors, error: instructorsError } = await supabase
        .from('instructor')
        .select('instructorid, instructorname, instructoremail, instructorphone, instructorspecialization, instructorbio');
      if (instructorsError) throw instructorsError;

      // Optional ward filter -> compute instructor ids in that ward
      let scopedInstructorIds: string[] | null = null;
      if (wardFilter) {
        const inWard = (instructors || []).filter(i => emailToWard.get(i.instructoremail) === wardFilter);
        scopedInstructorIds = inWard.map(i => i.instructorid);
      }

      // Fetch groups (optionally by instructor scope and groupname)
      let groupQuery = supabase
        .from('group')
        .select('*');

      if (scopedInstructorIds && scopedInstructorIds.length > 0) {
        groupQuery = groupQuery.in('instructorid', scopedInstructorIds);
      }
      if (wardFilter && (!scopedInstructorIds || scopedInstructorIds.length === 0)) {
        // No instructors found for ward -> return empty early
        return { success: true, data: [] };
      }
      if (groupname) {
        groupQuery = groupQuery.ilike('groupname', `%${groupname}%`);
      }

      const { data: groups, error: groupsError } = await groupQuery;
      if (groupsError) throw groupsError;
      const groupIds = (groups || []).map(g => g.groupid);

      // Students in these groups (or all if no groups found -> empty)
      const { data: students, error: studentsError } = await supabase
        .from('student')
        .select('studentid, studentname, studentemail, studentphone, groupid, instructorid, status, enrollment_date')
        .in('groupid', groupIds.length ? groupIds : ['00000000-0000-0000-0000-000000000000']);
      if (studentsError) throw studentsError;

      // Attendance for these groups
      const { data: attendance, error: attendanceError } = await supabase
        .from('attendance')
        .select('id, studentid, groupid, weeknumber, attendancedate, status, notes')
        .in('groupid', groupIds.length ? groupIds : ['00000000-0000-0000-0000-000000000000']);
      if (attendanceError) throw attendanceError;

      // Build maps
      const instructorById = new Map((instructors || []).map(i => [i.instructorid, i]));
      const studentsByGroup = new Map<string, any[]>();
      (students || []).forEach(s => {
        if (!studentsByGroup.has(s.groupid)) studentsByGroup.set(s.groupid, []);
        studentsByGroup.get(s.groupid)!.push(s);
      });
      const attendanceByGroup = new Map<string, any[]>();
      (attendance || []).forEach(a => {
        if (!attendanceByGroup.has(a.groupid)) attendanceByGroup.set(a.groupid, []);
        attendanceByGroup.get(a.groupid)!.push(a);
      });

      // Compose report per group
      const report = (groups || []).map(group => {
        const instructor = instructorById.get(group.instructorid) || null;
        const groupStudents = studentsByGroup.get(group.groupid) || [];
        const groupAttendance = attendanceByGroup.get(group.groupid) || [];

        const instructorWard = instructor ? emailToWard.get(instructor.instructoremail) || null : null;

        // Progress and status breakdown
        const statusCounts: Record<string, number> = { enrolled: 0, active: 0, completed: 0, dropped: 0, suspended: 0 };
        groupStudents.forEach(s => { if (s.status && statusCounts.hasOwnProperty(s.status)) statusCounts[s.status] += 1; });

        const attendanceSummary: Record<string, number> = { present: 0, absent: 0, late: 0, excused: 0, makeup: 0 };
        groupAttendance.forEach(a => { if (a.status && attendanceSummary.hasOwnProperty(a.status)) attendanceSummary[a.status] += 1; });

        const weeksCovered = new Set<number>();
        groupAttendance.forEach(a => weeksCovered.add(a.weeknumber));
        const progress = {
          weeksRecorded: weeksCovered.size,
          totalWeeks: 12,
          completionPercent: Math.round((weeksCovered.size / 12) * 100),
        };

        return {
          group: {
            groupid: group.groupid,
            groupname: group.groupname,
            groupdescription: group.groupdescription,
            startdate: group.startdate,
            enddate: group.enddate,
            maxstudents: group.maxstudents,
            currentstudents: group.currentstudents,
            status: group.status,
          },
          instructor: instructor ? {
            instructorid: instructor.instructorid,
            instructorname: instructor.instructorname,
            instructoremail: instructor.instructoremail,
            instructorphone: instructor.instructorphone,
            instructorspecialization: instructor.instructorspecialization,
            instructorbio: instructor.instructorbio,
            ward: instructorWard,
          } : null,
          students: groupStudents,
          breakdown: {
            studentStatus: statusCounts,
            attendanceSummary,
            progress,
          }
        };
      });

      return {
        success: true,
        data: report,
      };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new InternalServerErrorException(`Failed to fetch stake reports: ${error.message}`);
    }
  }
}
