const StudyMaterial = require('../models/StudyMaterial');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const listStudyMaterials = asyncHandler(async (req, res) => {
  const { courseId, categoryId, search } = req.query;
  const filter = { isActive: true };

  if (courseId) {
    filter.courseId = courseId;
  }
  if (categoryId) {
    filter.categoryId = categoryId;
  }
  if (search && search.trim()) {
    filter.title = { $regex: search.trim(), $options: 'i' };
  }

  const materials = await StudyMaterial.find(filter)
    .populate('categoryId', 'name slug icon colorHex')
    .populate('courseId', 'title shortName code programType')
    .sort({ createdAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: materials });
});

module.exports = { listStudyMaterials };
