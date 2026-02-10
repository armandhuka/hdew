from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime, timedelta
from jose import JWTError, jwt
from passlib.context import CryptContext
from bson import ObjectId
import traceback

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
SECRET_KEY = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_DAYS = 30

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Helper functions
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=ACCESS_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication")
    
    user = await db.users.find_one({"_id": ObjectId(user_id)})
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user

# Pydantic Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str  # student, teacher
    country: Optional[str] = None
    phone: Optional[str] = None

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str
    country: Optional[str] = None
    phone: Optional[str] = None
    is_approved: bool
    profile_image: Optional[str] = None

class CourseCreate(BaseModel):
    title: str
    description: str
    category: str
    is_free: bool = True
    price: float = 0.0
    thumbnail_image: Optional[str] = None

class CourseResponse(BaseModel):
    id: str
    title: str
    description: str
    category: str
    teacher_id: str
    teacher_name: str
    is_free: bool
    price: float
    thumbnail_image: Optional[str]
    status: str
    total_students: int = 0
    rating_avg: float = 0.0
    created_at: datetime

class ModuleCreate(BaseModel):
    course_id: str
    title: str
    order: int
    description: Optional[str] = None

class LectureCreate(BaseModel):
    course_id: str
    module_id: str
    title: str
    order: int
    video_url: str
    duration: Optional[int] = None
    pdf_notes: Optional[str] = None

class EnrollmentCreate(BaseModel):
    course_id: str

class ProgressUpdate(BaseModel):
    course_id: str
    lecture_id: str
    watch_time: int
    completed: bool = False

# Initialize default categories
async def init_categories():
    categories = [
        {"name": "Quran with Tajweed", "description": "Learn to recite Quran with proper Tajweed rules"},
        {"name": "Hifz", "description": "Memorization of the Holy Quran"},
        {"name": "Tafseer", "description": "Understanding and interpretation of Quran"},
        {"name": "Hadith", "description": "Study of Prophet's sayings and traditions"},
        {"name": "Fiqh", "description": "Islamic jurisprudence and rulings"},
        {"name": "Arabic Language", "description": "Learn Arabic language fundamentals"},
        {"name": "Islamic History", "description": "History of Islam and Muslims"},
        {"name": "Seerah", "description": "Life and biography of Prophet Muhammad (PBUH)"},
        {"name": "Kids Islamic Courses", "description": "Islamic education for children"}
    ]
    
    for cat in categories:
        existing = await db.categories.find_one({"name": cat["name"]})
        if not existing:
            await db.categories.insert_one(cat)

# AUTH ENDPOINTS
@api_router.post("/auth/register")
async def register(user: UserRegister):
    # Check if user exists
    existing = await db.users.find_one({"email": user.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user_dict = user.dict()
    user_dict["password_hash"] = get_password_hash(user.password)
    del user_dict["password"]
    user_dict["created_at"] = datetime.utcnow()
    user_dict["is_active"] = True
    user_dict["is_approved"] = True if user.role == "student" else False
    user_dict["profile_image"] = None
    
    result = await db.users.insert_one(user_dict)
    
    # Create token
    token = create_access_token({"sub": str(result.inserted_id)})
    
    return {
        "token": token,
        "user": {
            "id": str(result.inserted_id),
            "email": user.email,
            "name": user.name,
            "role": user.role,
            "is_approved": user_dict["is_approved"]
        }
    }

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email})
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    if not user.get("is_active"):
        raise HTTPException(status_code=403, detail="Account is deactivated")
    
    token = create_access_token({"sub": str(user["_id"])})
    
    return {
        "token": token,
        "user": {
            "id": str(user["_id"]),
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
            "is_approved": user.get("is_approved", True),
            "profile_image": user.get("profile_image")
        }
    }

@api_router.get("/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return {
        "id": str(current_user["_id"]),
        "email": current_user["email"],
        "name": current_user["name"],
        "role": current_user["role"],
        "country": current_user.get("country"),
        "phone": current_user.get("phone"),
        "is_approved": current_user.get("is_approved", True),
        "profile_image": current_user.get("profile_image")
    }

# COURSE ENDPOINTS
@api_router.get("/courses")
async def get_courses(category: Optional[str] = None):
    query = {"status": "approved"}
    if category:
        query["category"] = category
    
    courses = await db.courses.find(query).to_list(100)
    
    result = []
    for course in courses:
        teacher = await db.users.find_one({"_id": ObjectId(course["teacher_id"])})
        result.append({
            "id": str(course["_id"]),
            "title": course["title"],
            "description": course["description"],
            "category": course["category"],
            "teacher_id": course["teacher_id"],
            "teacher_name": teacher["name"] if teacher else "Unknown",
            "is_free": course["is_free"],
            "price": course.get("price", 0),
            "thumbnail_image": course.get("thumbnail_image"),
            "status": course["status"],
            "total_students": course.get("total_students", 0),
            "rating_avg": course.get("rating_avg", 0),
            "created_at": course["created_at"]
        })
    
    return result

@api_router.get("/courses/{course_id}")
async def get_course_detail(course_id: str):
    try:
        course = await db.courses.find_one({"_id": ObjectId(course_id)})
        if not course:
            raise HTTPException(status_code=404, detail="Course not found")
        
        teacher = await db.users.find_one({"_id": ObjectId(course["teacher_id"])})
        
        # Get modules and lectures
        modules = await db.course_modules.find({"course_id": course_id}).sort("order", 1).to_list(100)
        
        modules_with_lectures = []
        for module in modules:
            lectures = await db.course_lectures.find({
                "module_id": str(module["_id"]),
                "course_id": course_id
            }).sort("order", 1).to_list(100)
            
            lectures_list = [{
                "id": str(lec["_id"]),
                "title": lec["title"],
                "order": lec["order"],
                "video_url": lec["video_url"],
                "duration": lec.get("duration"),
                "pdf_notes": lec.get("pdf_notes")
            } for lec in lectures]
            
            modules_with_lectures.append({
                "id": str(module["_id"]),
                "title": module["title"],
                "order": module["order"],
                "description": module.get("description"),
                "lectures": lectures_list
            })
        
        return {
            "id": str(course["_id"]),
            "title": course["title"],
            "description": course["description"],
            "category": course["category"],
            "teacher_id": course["teacher_id"],
            "teacher_name": teacher["name"] if teacher else "Unknown",
            "is_free": course["is_free"],
            "price": course.get("price", 0),
            "thumbnail_image": course.get("thumbnail_image"),
            "status": course["status"],
            "total_students": course.get("total_students", 0),
            "rating_avg": course.get("rating_avg", 0),
            "created_at": course["created_at"],
            "modules": modules_with_lectures
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/categories")
async def get_categories():
    categories = await db.categories.find().to_list(100)
    return [{"id": str(cat["_id"]), "name": cat["name"], "description": cat["description"]} for cat in categories]

# ENROLLMENT ENDPOINTS
@api_router.post("/enrollments")
async def enroll_course(enrollment: EnrollmentCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only students can enroll")
    
    # Check if already enrolled
    existing = await db.enrollments.find_one({
        "student_id": str(current_user["_id"]),
        "course_id": enrollment.course_id
    })
    
    if existing:
        raise HTTPException(status_code=400, detail="Already enrolled in this course")
    
    # Create enrollment
    enroll_dict = {
        "student_id": str(current_user["_id"]),
        "course_id": enrollment.course_id,
        "enrolled_at": datetime.utcnow(),
        "progress": 0,
        "last_watched_lecture_id": None,
        "completed": False
    }
    
    await db.enrollments.insert_one(enroll_dict)
    
    # Update course student count
    await db.courses.update_one(
        {"_id": ObjectId(enrollment.course_id)},
        {"$inc": {"total_students": 1}}
    )
    
    return {"message": "Enrolled successfully"}

@api_router.get("/my-courses")
async def get_my_courses(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only students can view enrolled courses")
    
    enrollments = await db.enrollments.find({"student_id": str(current_user["_id"])}).to_list(100)
    
    result = []
    for enroll in enrollments:
        course = await db.courses.find_one({"_id": ObjectId(enroll["course_id"])})
        if course:
            teacher = await db.users.find_one({"_id": ObjectId(course["teacher_id"])})
            result.append({
                "id": str(course["_id"]),
                "title": course["title"],
                "description": course["description"],
                "category": course["category"],
                "teacher_name": teacher["name"] if teacher else "Unknown",
                "thumbnail_image": course.get("thumbnail_image"),
                "progress": enroll.get("progress", 0),
                "last_watched_lecture_id": enroll.get("last_watched_lecture_id"),
                "enrolled_at": enroll["enrolled_at"]
            })
    
    return result

@api_router.post("/progress")
async def update_progress(progress: ProgressUpdate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "student":
        raise HTTPException(status_code=403, detail="Only students can update progress")
    
    # Update or create progress entry
    await db.course_progress.update_one(
        {
            "student_id": str(current_user["_id"]),
            "course_id": progress.course_id,
            "lecture_id": progress.lecture_id
        },
        {
            "$set": {
                "watch_time": progress.watch_time,
                "watched": True,
                "completed_at": datetime.utcnow() if progress.completed else None
            }
        },
        upsert=True
    )
    
    # Update enrollment
    await db.enrollments.update_one(
        {
            "student_id": str(current_user["_id"]),
            "course_id": progress.course_id
        },
        {"$set": {"last_watched_lecture_id": progress.lecture_id}}
    )
    
    return {"message": "Progress updated"}

@api_router.get("/progress/{course_id}")
async def get_progress(course_id: str, current_user: dict = Depends(get_current_user)):
    progress = await db.course_progress.find({
        "student_id": str(current_user["_id"]),
        "course_id": course_id
    }).to_list(1000)
    
    return [{"lecture_id": p["lecture_id"], "watch_time": p["watch_time"], "watched": p.get("watched", False)} for p in progress]

# TEACHER ENDPOINTS
@api_router.post("/teacher/courses")
async def create_course(course: CourseCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "teacher":
        raise HTTPException(status_code=403, detail="Only teachers can create courses")
    
    if not current_user.get("is_approved"):
        raise HTTPException(status_code=403, detail="Teacher account not approved yet")
    
    course_dict = course.dict()
    course_dict["teacher_id"] = str(current_user["_id"])
    course_dict["status"] = "pending"
    course_dict["created_at"] = datetime.utcnow()
    course_dict["total_students"] = 0
    course_dict["rating_avg"] = 0.0
    
    result = await db.courses.insert_one(course_dict)
    
    return {"id": str(result.inserted_id), "message": "Course created, pending approval"}

@api_router.get("/teacher/courses")
async def get_teacher_courses(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "teacher":
        raise HTTPException(status_code=403, detail="Only teachers can view their courses")
    
    courses = await db.courses.find({"teacher_id": str(current_user["_id"])}).to_list(100)
    
    return [{
        "id": str(course["_id"]),
        "title": course["title"],
        "description": course["description"],
        "category": course["category"],
        "status": course["status"],
        "total_students": course.get("total_students", 0),
        "created_at": course["created_at"]
    } for course in courses]

@api_router.post("/teacher/modules")
async def create_module(module: ModuleCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "teacher":
        raise HTTPException(status_code=403, detail="Only teachers can create modules")
    
    # Verify course belongs to teacher
    course = await db.courses.find_one({"_id": ObjectId(module.course_id)})
    if not course or course["teacher_id"] != str(current_user["_id"]):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    module_dict = module.dict()
    result = await db.course_modules.insert_one(module_dict)
    
    return {"id": str(result.inserted_id), "message": "Module created"}

@api_router.post("/teacher/lectures")
async def create_lecture(lecture: LectureCreate, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "teacher":
        raise HTTPException(status_code=403, detail="Only teachers can create lectures")
    
    # Verify course belongs to teacher
    course = await db.courses.find_one({"_id": ObjectId(lecture.course_id)})
    if not course or course["teacher_id"] != str(current_user["_id"]):
        raise HTTPException(status_code=403, detail="Not authorized")
    
    lecture_dict = lecture.dict()
    result = await db.course_lectures.insert_one(lecture_dict)
    
    return {"id": str(result.inserted_id), "message": "Lecture created"}

# ADMIN ENDPOINTS
@api_router.get("/admin/teachers/pending")
async def get_pending_teachers(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    
    teachers = await db.users.find({"role": "teacher", "is_approved": False}).to_list(100)
    
    return [{
        "id": str(t["_id"]),
        "name": t["name"],
        "email": t["email"],
        "country": t.get("country"),
        "created_at": t["created_at"]
    } for t in teachers]

@api_router.put("/admin/teachers/{teacher_id}/approve")
async def approve_teacher(teacher_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    
    await db.users.update_one(
        {"_id": ObjectId(teacher_id)},
        {"$set": {"is_approved": True}}
    )
    
    return {"message": "Teacher approved"}

@api_router.get("/admin/courses/pending")
async def get_pending_courses(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    
    courses = await db.courses.find({"status": "pending"}).to_list(100)
    
    result = []
    for course in courses:
        teacher = await db.users.find_one({"_id": ObjectId(course["teacher_id"])})
        result.append({
            "id": str(course["_id"]),
            "title": course["title"],
            "description": course["description"],
            "category": course["category"],
            "teacher_name": teacher["name"] if teacher else "Unknown",
            "created_at": course["created_at"]
        })
    
    return result

@api_router.put("/admin/courses/{course_id}/approve")
async def approve_course(course_id: str, current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    
    await db.courses.update_one(
        {"_id": ObjectId(course_id)},
        {"$set": {"status": "approved"}}
    )
    
    return {"message": "Course approved"}

@api_router.get("/admin/stats")
async def get_admin_stats(current_user: dict = Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    
    total_students = await db.users.count_documents({"role": "student"})
    total_teachers = await db.users.count_documents({"role": "teacher", "is_approved": True})
    pending_teachers = await db.users.count_documents({"role": "teacher", "is_approved": False})
    total_courses = await db.courses.count_documents({"status": "approved"})
    pending_courses = await db.courses.count_documents({"status": "pending"})
    total_enrollments = await db.enrollments.count_documents({})
    
    return {
        "total_students": total_students,
        "total_teachers": total_teachers,
        "pending_teachers": pending_teachers,
        "total_courses": total_courses,
        "pending_courses": pending_courses,
        "total_enrollments": total_enrollments
    }

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    await init_categories()
    logger.info("Muslim Academy API started")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
