const dashboardService = require('./dashboard.service');

exports.getDashboard = async (req, res) => {
  try {
    const dashboard = await dashboardService.getDashboard(req.user);
    return res.status(200).json({
      message: 'Dashboard analytics fetched successfully',
      data: dashboard,
    });
  } catch (error) {
    return res.status(500).json({
      message: 'Failed to fetch dashboard analytics',
    });
  }
};
