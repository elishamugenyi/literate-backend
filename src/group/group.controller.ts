import { Controller, Post, Get, Put, Delete, Body, Param, Query, UseGuards, Request, ForbiddenException, BadRequestException } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GroupService } from './group.service';
import { Validator } from '../common/validator';

// DTOs for group management
export class AssignGroupDto {
  instructorname: string;
  instructoremail: string;
  instructorphone?: string;
  instructorspecialization?: string;
  instructorbio?: string;
  groupname: string;
  groupdescription?: string;
  startdate: string;
  enddate: string;
  maxstudents?: number;
}

export class MarkAttendanceDto {
  studentid: string;
  groupid: string;
  weeknumber: number;
  attendancedate: string;
  status: 'present' | 'absent' | 'late' | 'excused' | 'makeup';
  notes?: string;
}

export class MarkAttendanceForWeekDto {
  studentid: string;
  status: 'present' | 'absent' | 'late' | 'excused' | 'makeup';
  notes?: string;
}

export class JoinGroupDto {
  groupid: string;
  studentname: string;
  studentemail: string;
  studentphone?: string;
  notes?: string;
}

export class SearchGroupsDto {
  specialization?: string;
  startdate?: string;
  enddate?: string;
  maxstudents?: number;
  status?: 'active' | 'inactive' | 'completed' | 'cancelled';
}

@Controller('group')
@UseGuards(JwtAuthGuard)
export class GroupController {
  constructor(private readonly groupService: GroupService) {}

  // =====================================================
  // ELDER'S QUORUM ROUTES (role: "eq")
  // =====================================================

  @Post('assign')
  async assignGroupToInstructor(@Body() assignGroupDto: AssignGroupDto, @Request() req: any) {
    // Check if user has Elder's Quorum role
    if (req.user.role !== 'eq') {
      throw new ForbiddenException('Access denied. Only Elder\'s Quorum members can assign groups.');
    }

    // Validate input
    Validator.validateRequiredFields(assignGroupDto, [
      'instructorname', 'instructoremail', 'groupname', 'startdate', 'enddate'
    ]);

    // Validate dates
    if (!Validator.validateDate(assignGroupDto.startdate) || !Validator.validateDate(assignGroupDto.enddate)) {
      throw new BadRequestException('Invalid date format');
    }

    // Parse dates and validate that end date is after start date
    const startDate = new Date(assignGroupDto.startdate.split('-').reverse().join('-'));
    const endDate = new Date(assignGroupDto.enddate.split('-').reverse().join('-'));
    
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      throw new BadRequestException('Invalid date format. Please use DD-MM-YYYY format');
    }

    if (endDate <= startDate) {
      throw new BadRequestException('End date must be after start date');
    }

    // Validate 12-week constraint (84 days +/- 7 days for flexibility)
    const daysDiff = Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
    if (daysDiff < 77 || daysDiff > 91) {
      throw new BadRequestException('Group duration must be approximately 12 weeks (77-91 days)');
    }

    return await this.groupService.assignGroupToInstructor(assignGroupDto);
  }

  @Get('assignments')
  async getGroupAssignments(@Request() req: any) {
    // Check if user has Elder's Quorum or Bishop role
    if (req.user.role !== 'eq' && req.user.role !== 'bishop') {
      throw new ForbiddenException('Access denied. Only Elder\'s Quorum members or Bishops can view group assignments.');
    }

    return await this.groupService.getGroupAssignments(req.user.id);
  }

  @Put('assignment/:groupid')
  async updateGroupAssignment(
    @Param('groupid') groupid: string,
    @Body() assignGroupDto: Partial<AssignGroupDto>,
    @Request() req: any
  ) {
    // Check if user has Elder's Quorum role
    if (req.user.role !== 'eq') {
      throw new ForbiddenException('Access denied. Only Elder\'s Quorum members can update group assignments.');
    }

    // Add detailed debugging
    console.log('=== UPDATE GROUP ASSIGNMENT DEBUG ===');
    console.log('Group ID from params:', groupid);
    console.log('Request body type:', typeof req.body);
    console.log('Request body:', req.body);
    console.log('assignGroupDto type:', typeof assignGroupDto);
    console.log('assignGroupDto:', assignGroupDto);
    console.log('Request headers:', req.headers);
    console.log('=====================================');

    // Fallback: if assignGroupDto is empty, try to get it from req.body
    if (!assignGroupDto || Object.keys(assignGroupDto).length === 0) {
      console.log('assignGroupDto is empty, trying req.body...');
      assignGroupDto = req.body;
      console.log('Fallback assignGroupDto from req.body:', assignGroupDto);
    }

    // Add validation for the request body
    if (!assignGroupDto || typeof assignGroupDto !== 'object') {
      throw new BadRequestException(`Request body is required and must be an object. Received: ${typeof assignGroupDto} - ${JSON.stringify(assignGroupDto)}`);
    }

    console.log('Controller received update data:', assignGroupDto); // Debug log

    // Validate that at least one field is provided for update
    const hasUpdates = Object.keys(assignGroupDto).some(key => assignGroupDto[key] !== undefined);
    if (!hasUpdates) {
      throw new BadRequestException('At least one field must be provided for update');
    }

    // If dates are provided, validate them
    if (assignGroupDto.startdate || assignGroupDto.enddate) {
      if (assignGroupDto.startdate && !Validator.validateDate(assignGroupDto.startdate)) {
        throw new BadRequestException('Invalid start date format');
      }
      if (assignGroupDto.enddate && !Validator.validateDate(assignGroupDto.enddate)) {
        throw new BadRequestException('Invalid end date format');
      }
      
      // If both dates are provided, validate the relationship
      if (assignGroupDto.startdate && assignGroupDto.enddate) {
        const startDate = new Date(assignGroupDto.startdate.split('-').reverse().join('-'));
        const endDate = new Date(assignGroupDto.enddate.split('-').reverse().join('-'));
        
        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
          throw new BadRequestException('Invalid date format. Please use DD-MM-YYYY format');
        }

        if (endDate <= startDate) {
          throw new BadRequestException('End date must be after start date');
        }
      }
    }

    return await this.groupService.updateGroupAssignment(groupid, assignGroupDto);
  }

  @Delete('assignment/:groupid')
  async deleteGroupAssignment(@Param('groupid') groupid: string, @Request() req: any) {
    // Check if user has Elder's Quorum role
    if (req.user.role !== 'eq') {
      throw new ForbiddenException('Access denied. Only Elder\'s Quorum members can delete group assignments.');
    }

    return await this.groupService.deleteGroupAssignment(groupid);
  }

  // =====================================================
  // INSTRUCTOR ROUTES (role: "instructor")
  // =====================================================

  @Post('attendance')
  async markAttendance(@Body() markAttendanceDto: MarkAttendanceDto, @Request() req: any) {
    // Check if user has instructor role
    if (req.user.role !== 'instructor') {
      throw new ForbiddenException('Access denied. Only instructors can mark attendance.');
    }

    // Validate input
    Validator.validateRequiredFields(markAttendanceDto, [
      'studentid', 'groupid', 'weeknumber', 'attendancedate', 'status'
    ]);

    // Validate week number (1-12)
    if (markAttendanceDto.weeknumber < 1 || markAttendanceDto.weeknumber > 12) {
      throw new BadRequestException('Week number must be between 1 and 12');
    }

    // Validate attendance status
    const validStatuses = ['present', 'absent','late', 'excused', 'makeup'];
    if (!validStatuses.includes(markAttendanceDto.status)) {
      throw new BadRequestException(`Invalid attendance status. Must be one of: ${validStatuses.join(', ')}`);
    }

    return await this.groupService.markAttendance(markAttendanceDto, req.user.id);
  }

  @Get('attendance/:groupid')
  async getAttendance(
    @Param('groupid') groupid: string,
    @Request() req: any,
    @Query('weeknumber') weeknumber?: string
  ) {
    // Check if user has instructor role
    if (req.user.role !== 'instructor') {
      throw new ForbiddenException('Access denied. Only instructors can view attendance.');
    }

    const week = weeknumber ? parseInt(weeknumber) : undefined;
    return await this.groupService.getAttendance(groupid, week);
  }

  @Get('attendance/:groupid/week/:weeknumber')
  async getAttendanceByWeek(
    @Param('groupid') groupid: string,
    @Param('weeknumber') weeknumber: string,
    @Request() req: any
  ) {
    // Check if user has instructor role
    if (req.user.role !== 'instructor') {
      throw new ForbiddenException('Access denied. Only instructors can view attendance.');
    }

    const week = parseInt(weeknumber);
    if (isNaN(week) || week < 1 || week > 12) {
      throw new BadRequestException('Week number must be between 1 and 12');
    }

    return await this.groupService.getAttendanceByWeek(groupid, week);
  }

  @Get('attendance/:groupid/week/:weeknumber/students')
  async getStudentsWithAttendanceForWeek(
    @Param('groupid') groupid: string,
    @Param('weeknumber') weeknumber: string,
    @Request() req: any
  ) {
    // Check if user has instructor role
    if (req.user.role !== 'instructor') {
      throw new ForbiddenException('Access denied. Only instructors can view students with attendance.');
    }

    const week = parseInt(weeknumber);
    if (isNaN(week) || week < 1 || week > 12) {
      throw new BadRequestException('Week number must be between 1 and 12');
    }

    return await this.groupService.getStudentsWithAttendanceForWeek(groupid, week);
  }

  @Post('attendance/:groupid/week/:weeknumber')
  async markAttendanceForWeek(
    @Param('groupid') groupid: string,
    @Param('weeknumber') weeknumber: string,
    @Body() attendanceData: MarkAttendanceForWeekDto[],
    @Request() req: any
  ) {
    // Check if user has instructor role
    if (req.user.role !== 'instructor') {
      throw new ForbiddenException('Access denied. Only instructors can mark attendance.');
    }

    // Validate week number
    const week = parseInt(weeknumber);
    if (isNaN(week) || week < 1 || week > 12) {
      throw new BadRequestException('Week number must be between 1 and 12');
    }

    // Validate attendance data
    if (!Array.isArray(attendanceData) || attendanceData.length === 0) {
      throw new BadRequestException('Attendance data must be a non-empty array');
    }

    // Validate each attendance record
    const validStatuses = ['present', 'absent', 'late','excused','makeup'];
    for (const record of attendanceData) {
      if (!record.studentid || !record.status) {
        throw new BadRequestException('Each attendance record must have studentid and status');
      }
      if (!validStatuses.includes(record.status)) {
        throw new BadRequestException(`Invalid attendance status. Must be one of: ${validStatuses.join(', ')}`);
      }
    }

    return await this.groupService.markAttendanceForWeek(groupid, week, attendanceData, req.user.id);
  }

  @Put('attendance/:id')
  async updateAttendance(
    @Param('id') id: string,
    @Body() markAttendanceDto: Partial<MarkAttendanceDto>,
    @Request() req: any
  ) {
    // Check if user has instructor role
    if (req.user.role !== 'instructor') {
      throw new ForbiddenException('Access denied. Only instructors can update attendance.');
    }

    return await this.groupService.updateAttendance(id, markAttendanceDto, req.user.id);
  }

  @Get('my-groups')
  async getMyGroups(@Request() req: any) {
    // Check if user has instructor role 
    if (req.user.role !== 'instructor') {
      throw new ForbiddenException('Access denied. Only instructors can view their groups.');
    }

    return await this.groupService.getInstructorGroups(req.user.id);
  }

  @Get('my-students/:groupid')
  async getMyStudents(@Param('groupid') groupid: string, @Request() req: any) {
    // Check if user has instructor role
    if (req.user.role !== 'instructor') {
      throw new ForbiddenException('Access denied. Only instructors can view their students.');
    }

    return await this.groupService.getInstructorStudents(req.user.id, groupid);
  }

  @Get('my-group-details')
  async getMyGroupDetails(@Request() req: any, @Query('studentemail') studentemail?: string) {
    let email = studentemail;

    if (!email && req?.body) {
      if (Array.isArray(req.body) && req.body.length > 0 && req.body[0]?.studentemail) {
        email = req.body[0].studentemail;
      } else if (typeof req.body === 'object' && req.body.studentemail) {
        email = req.body.studentemail;
      }
    }

    return await this.groupService.getMyGroupDetails(req.user.id, email);
  }

  // =====================================================
  // STUDENT ROUTES (any authenticated user can search, but only students can join)
  // =====================================================

  @Get('search')
  async searchAvailableGroups(@Query() searchGroupsDto: SearchGroupsDto) {
    return await this.groupService.searchAvailableGroups(searchGroupsDto);
  }

  @Get('available')
  async getAvailableGroups(@Request() req: any) {
    return await this.groupService.getAvailableGroups(req.user.id);
  }

  @Post('join')
  async joinGroup(@Body() joinGroupDto: JoinGroupDto, @Request() req: any) {
    // Validate input
    Validator.validateRequiredFields(joinGroupDto, [
      'groupid', 'studentname', 'studentemail'
    ]);

    // Validate email format
    if (!Validator.validateEmail(joinGroupDto.studentemail)) {
      throw new BadRequestException('Invalid email format');
    }

    return await this.groupService.joinGroup(joinGroupDto, req.user.id);
  }

  @Get('my-enrollment')
  async getMyEnrollment(@Request() req: any) {
    return await this.groupService.getStudentEnrollment(req.user.id);
  }

  @Get('attendance-report/:groupid')
  async getMyAttendanceReport(@Param('groupid') groupid: string, @Request() req: any) {
    return await this.groupService.getStudentAttendanceReport(req.user.id, groupid);
  }

  // =====================================================
  // GENERAL ROUTES (for all authenticated users) and stake reps
  // =====================================================

  @Get('instructors')
  async getInstructors() {
    return await this.groupService.getInstructors();
  }

  @Get('groups')
  async getAllGroups() {
    return await this.groupService.getAllGroups();
  }

  @Get('group/:groupid')
  async getGroupDetails(@Param('groupid') groupid: string) {
    return await this.groupService.getGroupDetails(groupid);
  }

  @Get('stake_reports')
  async getStakeReports(@Request() req: any, @Query('groupname') groupname?: string, @Query('ward') ward?: string) {
    return await this.groupService.getStakeReports(req.user.id, groupname, ward);
  }   
}
