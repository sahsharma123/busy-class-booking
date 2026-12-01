const alertsService = require('./alerts.service');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const isValidId = (id) => typeof id === 'string' && UUID_PATTERN.test(id);

const sendError = (res, error, fallbackMessage) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  return res.status(500).json({ message: fallbackMessage });
};

exports.getMembershipExpiryAlerts = async (req, res) => {
  try {
    const alerts = await alertsService.getMembershipExpiryAlerts();
    return res.status(200).json({
      message: 'Membership expiry alerts fetched successfully',
      data: alerts,
    });
  } catch (error) {
    return sendError(res, error, 'Failed to fetch membership expiry alerts');
  }
};

exports.dismissMembershipExpiryAlert = async (req, res) => {
  if (!isValidId(req.params.memberId)) {
    return res.status(400).json({ message: 'Invalid member ID' });
  }

  try {
    const member = await alertsService.getMemberForExpiryAlert(req.params.memberId);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }
    if (!member.membershipExpiresAt || !alertsService.isCurrentExpiryAlert(member.membershipExpiresAt)) {
      return res.status(409).json({ message: 'Member has no active membership expiry alert' });
    }

    await alertsService.dismissMembershipExpiryAlert(member.id, member.membershipExpiresAt);
    return res.status(200).json({ message: 'Membership expiry alert dismissed successfully' });
  } catch (error) {
    return sendError(res, error, 'Failed to dismiss membership expiry alert');
  }
};
