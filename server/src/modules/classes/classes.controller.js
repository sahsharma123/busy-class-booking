const classesService = require('./classes.service');

exports.createClass = async (req, res) => {
  try {
    const newClass = await classesService.createClass(req.body);

    res.status(201).json({
      message: 'Class created successfully',
      data: newClass,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to create class',
    });
  }
};

exports.getAllClasses = async (req, res) => {
  try {
    const classes = await classesService.getAllClasses();

    res.status(200).json({
      message: 'Classes fetched successfully',
      data: classes,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch classes',
    });
  }
};

// Update a class
exports.updateClass = async (req, res) => {
  try {
    const updatedClass = await classesService.updateClass(
      req.params.id,
      req.body
    );

    res.status(200).json({
      message: 'Class updated successfully',
      data: updatedClass,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to update class',
    });
  }
};

// Archive a class
exports.archiveClass = async (req, res) => {
  try {
    const archivedClass = await classesService.archiveClass(
      req.params.id
    );

    res.status(200).json({
      message: 'Class archived successfully',
      data: archivedClass,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to archive class',
    });
  }
};

// Get archived classes
exports.getArchivedClasses = async (req, res) => {
  try {
    const classes = await classesService.getArchivedClasses();

    res.status(200).json({
      message: 'Archived classes fetched successfully',
      data: classes,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch archived classes',
    });
  }
};

// Restore a class
exports.restoreClass = async (req, res) => {
  try {
    const restoredClass = await classesService.restoreClass(
      req.params.id
    );

    res.status(200).json({
      message: 'Class restored successfully',
      data: restoredClass,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to restore class',
    });
  }
};