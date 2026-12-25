const mongoose = require('mongoose');

const videoLectureSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Video title is required'],
      trim: true,
      maxlength: [140, 'Video title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
      index: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      default: null,
      index: true,
    },
    youtubeUrl: {
      type: String,
      required: [true, 'YouTube video URL is required'],
      trim: true,
    },
    youtubeId: {
      type: String,
      required: [true, 'Valid YouTube video ID is required'],
      trim: true,
    },
    thumbnailUrl: {
      type: String,
      default: '',
    },
    durationLabel: {
      type: String,
      default: '',
      trim: true,
      maxlength: 30,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    collection: 'video_lectures',
    timestamps: true,
  }
);

videoLectureSchema.index({ isActive: 1, courseId: 1, categoryId: 1, createdAt: -1 });

module.exports = mongoose.model('VideoLecture', videoLectureSchema);
