import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Splash } from './screens/Splash/Splash';
import { ChooseRole } from './screens/ChooseRole/ChooseRole';
import { Onboarding } from './screens/Onboarding/Onboarding';
import { Phone } from './screens/auth/Phone';
import { VerifyCode } from './screens/auth/VerifyCode';
import { YourName } from './screens/auth/YourName';
import { YourAddress } from './screens/auth/YourAddress';
import { ReturningUser } from './screens/auth/ReturningUser';
import { ForgotPassword } from './screens/auth/ForgotPassword';
import { Home } from './screens/Home/Home';
import { Bookings } from './screens/account/Bookings';
import { Wallet } from './screens/account/Wallet';
import { Account } from './screens/account/Account';
import { PersonalInfo } from './screens/account/PersonalInfo';
import { VerifyEmail } from './screens/account/VerifyEmail';
import { Notifications } from './screens/account/Notifications';
import { Chat } from './screens/account/Chat';
import { RequestWizardLayout } from './screens/request/RequestWizardLayout';
import { JobDetails } from './screens/request/JobDetails';
import { WhenAndWhere } from './screens/request/WhenAndWhere';
import { FairPrice } from './screens/request/FairPrice';
import { FindingHelpers } from './screens/request/FindingHelpers';
import { Offers } from './screens/request/Offers';
import { HelperProfile } from './screens/request/HelperProfile';
import { ReviewAndPay } from './screens/request/ReviewAndPay';
import { BookingConfirmed } from './screens/request/BookingConfirmed';
import { Tracking } from './screens/request/Tracking';
import { JobInProgress } from './screens/request/JobInProgress';
import { JobDone } from './screens/request/JobDone';
import { RateHelper } from './screens/request/RateHelper';
import { PayWithCash } from './screens/request/PayWithCash';
import { ConfirmCashPaid } from './screens/request/ConfirmCashPaid';
import { WaitingForHelper } from './screens/request/WaitingForHelper';
import { NoHelpersAvailable } from './screens/request/NoHelpersAvailable';
import { PaymentFailed } from './screens/request/PaymentFailed';
import { CancelBooking } from './screens/request/CancelBooking';
import { RescheduleBooking } from './screens/request/RescheduleBooking';
import { ReportProblem } from './screens/request/ReportProblem';
import { Safety } from './screens/request/Safety';
import { HelperLayout } from './screens/helper/HelperLayout';
import { HelperSplash } from './screens/helper/HelperSplash';
import { HelperOnboarding } from './screens/helper/HelperOnboarding';
import { HelperPhone } from './screens/helper/HelperPhone';
import { HelperName } from './screens/helper/HelperName';
import { HelperVerifyCode } from './screens/helper/HelperVerifyCode';
import { HelperServices } from './screens/helper/HelperServices';
import { HelperAreaHours } from './screens/helper/HelperAreaHours';
import { HelperVerifyIdentity } from './screens/helper/HelperVerifyIdentity';
import { HelperSelfie } from './screens/helper/HelperSelfie';
import { HelperPayout } from './screens/helper/HelperPayout';
import { HelperUnderReview } from './screens/helper/HelperUnderReview';
import { HelperHome } from './screens/helper/HelperHome';
import { HelperJobRequest } from './screens/helper/HelperJobRequest';
import { HelperCounterOffer } from './screens/helper/HelperCounterOffer';
import { HelperOfferSent } from './screens/helper/HelperOfferSent';
import { HelperJobWon } from './screens/helper/HelperJobWon';
import { HelperNotChosen } from './screens/helper/HelperNotChosen';
import { HelperNavigate } from './screens/helper/HelperNavigate';
import { HelperStartCode } from './screens/helper/HelperStartCode';
import { HelperJobInProgress } from './screens/helper/HelperJobInProgress';
import { HelperJobDone } from './screens/helper/HelperJobDone';
import { HelperCashReceived } from './screens/helper/HelperCashReceived';
import { HelperEarnings } from './screens/helper/HelperEarnings';
import { HelperWithdraw } from './screens/helper/HelperWithdraw';
import { HelperJobs } from './screens/helper/HelperJobs';
import { HelperMessages } from './screens/helper/HelperMessages';
import { HelperChat } from './screens/helper/HelperChat';
import { HelperProfilePage } from './screens/helper/HelperProfilePage';
import { HelperPersonalInfo } from './screens/helper/HelperPersonalInfo';

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/splash" replace /> },
  { path: '/splash', element: <Splash /> },
  { path: '/choose-role', element: <ChooseRole /> },
  { path: '/onboarding', element: <Onboarding /> },
  { path: '/phone', element: <Phone /> },
  { path: '/verify', element: <VerifyCode /> },
  { path: '/name', element: <YourName /> },
  { path: '/address', element: <YourAddress /> },
  { path: '/welcome-back', element: <ReturningUser /> },
  { path: '/forgot-password', element: <ForgotPassword /> },
  { path: '/home', element: <Home /> },
  { path: '/bookings', element: <Bookings /> },
  { path: '/wallet', element: <Wallet /> },
  { path: '/account', element: <Account /> },
  { path: '/personal-info', element: <PersonalInfo /> },
  { path: '/verify-email', element: <VerifyEmail /> },
  { path: '/notifications', element: <Notifications /> },
  { path: '/chat/:helperId', element: <Chat /> },
  {
    path: '/request',
    element: <RequestWizardLayout />,
    children: [
      { path: 'job-details', element: <JobDetails /> },
      { path: 'when-and-where', element: <WhenAndWhere /> },
      { path: 'fair-price', element: <FairPrice /> },
      { path: 'finding-helpers', element: <FindingHelpers /> },
      { path: 'offers', element: <Offers /> },
      { path: 'helper/:helperId', element: <HelperProfile /> },
      { path: 'review', element: <ReviewAndPay /> },
      { path: 'pay-cash', element: <PayWithCash /> },
      { path: 'confirmed', element: <BookingConfirmed /> },
      { path: 'waiting-for-helper/:bookingId?', element: <WaitingForHelper /> },
      { path: 'tracking/:bookingId?', element: <Tracking /> },
      { path: 'in-progress', element: <JobInProgress /> },
      { path: 'job-done', element: <JobDone /> },
      { path: 'confirm-cash', element: <ConfirmCashPaid /> },
      { path: 'rate', element: <RateHelper /> },
      { path: 'no-helpers', element: <NoHelpersAvailable /> },
      { path: 'payment-failed', element: <PaymentFailed /> },
      { path: 'cancel/:bookingId?', element: <CancelBooking /> },
      { path: 'reschedule/:bookingId?', element: <RescheduleBooking /> },
      { path: 'report', element: <ReportProblem /> },
      { path: 'safety', element: <Safety /> },
    ],
  },
  {
    path: '/helper',
    element: <HelperLayout />,
    children: [
      { path: 'splash', element: <HelperSplash /> },
      { path: 'onboarding', element: <HelperOnboarding /> },
      { path: 'phone', element: <HelperPhone /> },
      { path: 'name', element: <HelperName /> },
      { path: 'verify', element: <HelperVerifyCode /> },
      { path: 'services', element: <HelperServices /> },
      { path: 'area-hours', element: <HelperAreaHours /> },
      { path: 'verify-identity', element: <HelperVerifyIdentity /> },
      { path: 'selfie', element: <HelperSelfie /> },
      { path: 'payout', element: <HelperPayout /> },
      { path: 'under-review', element: <HelperUnderReview /> },
      { path: 'home', element: <HelperHome /> },
      { path: 'job-request/:bookingId', element: <HelperJobRequest /> },
      { path: 'counter-offer', element: <HelperCounterOffer /> },
      { path: 'offer-sent', element: <HelperOfferSent /> },
      // job-won/job-in-progress/job-done also need a bookingId-less fallback:
      // the local-only counter-offer -> offer-sent path (no backend support,
      // kept reachable per product decision) never carries a real booking id.
      { path: 'job-won', element: <HelperJobWon /> },
      { path: 'job-won/:bookingId', element: <HelperJobWon /> },
      { path: 'not-chosen', element: <HelperNotChosen /> },
      { path: 'navigate/:bookingId', element: <HelperNavigate /> },
      { path: 'start-code', element: <HelperStartCode /> },
      { path: 'job-in-progress', element: <HelperJobInProgress /> },
      { path: 'job-in-progress/:bookingId', element: <HelperJobInProgress /> },
      { path: 'job-done', element: <HelperJobDone /> },
      { path: 'job-done/:bookingId', element: <HelperJobDone /> },
      { path: 'cash-received', element: <HelperCashReceived /> },
      { path: 'earnings', element: <HelperEarnings /> },
      { path: 'withdraw', element: <HelperWithdraw /> },
      { path: 'jobs', element: <HelperJobs /> },
      { path: 'messages', element: <HelperMessages /> },
      { path: 'chat/:conversationId', element: <HelperChat /> },
      { path: 'profile', element: <HelperProfilePage /> },
      { path: 'personal-info', element: <HelperPersonalInfo /> },
    ],
  },
  { path: '*', element: <NotFound /> },
]);

function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center text-ink-faint text-sm">
      Page not found.
    </div>
  );
}
